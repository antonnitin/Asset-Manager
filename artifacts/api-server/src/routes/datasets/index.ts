import { Router, type IRouter } from "express";
import multer from "multer";
import { eq, desc } from "drizzle-orm";
import { db, datasetsTable, analysisResultsTable } from "@workspace/db";
import {
  GetDatasetParams,
  DeleteDatasetParams,
  AnalyzeDatasetParams,
  GetAnalysisParams,
  CleanDatasetParams,
} from "@workspace/api-zod";
import {
  parseCSV,
  analyzeColumns,
  computeSummaryStats,
  computeDistributions,
  computeCorrelations,
  detectAnomalies,
  cleanData,
  dataToCSV,
} from "../../lib/data-analysis";
import { activityTable } from "@workspace/db";

const router: IRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

router.get("/datasets", async (_req, res): Promise<void> => {
  const datasets = await db.select().from(datasetsTable).orderBy(desc(datasetsTable.createdAt));
  res.json(datasets);
});

router.post("/datasets", upload.single("file"), async (req, res): Promise<void> => {
  const file = req.file;
  const name = req.body?.name;

  if (!file || !name) {
    res.status(400).json({ error: "File and name are required" });
    return;
  }

  const rawData = file.buffer.toString("utf-8");
  const parsedData = parseCSV(rawData);
  const columnCount = parsedData.length > 0 ? Object.keys(parsedData[0]).length : 0;

  const [dataset] = await db.insert(datasetsTable).values({
    name,
    fileName: file.originalname,
    fileType: file.originalname.split(".").pop() || "csv",
    rowCount: parsedData.length,
    columnCount,
    sizeBytes: file.size,
    status: "uploaded",
    rawData,
  }).returning();

  await db.insert(activityTable).values({
    action: "dataset_uploaded",
    description: `Dataset "${name}" uploaded (${parsedData.length} rows, ${columnCount} columns)`,
  });

  res.status(201).json(dataset);
});

router.get("/datasets/:id", async (req, res): Promise<void> => {
  const params = GetDatasetParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [dataset] = await db.select().from(datasetsTable).where(eq(datasetsTable.id, params.data.id));
  if (!dataset) {
    res.status(404).json({ error: "Dataset not found" });
    return;
  }
  res.json(dataset);
});

router.delete("/datasets/:id", async (req, res): Promise<void> => {
  const params = DeleteDatasetParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [dataset] = await db.delete(datasetsTable).where(eq(datasetsTable.id, params.data.id)).returning();
  if (!dataset) {
    res.status(404).json({ error: "Dataset not found" });
    return;
  }
  res.sendStatus(204);
});

router.post("/datasets/:id/analyze", async (req, res): Promise<void> => {
  const params = AnalyzeDatasetParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [dataset] = await db.select().from(datasetsTable).where(eq(datasetsTable.id, params.data.id));
  if (!dataset) {
    res.status(404).json({ error: "Dataset not found" });
    return;
  }

  if (!dataset.rawData) {
    res.status(400).json({ error: "No data available for analysis" });
    return;
  }

  await db.update(datasetsTable).set({ status: "analyzing" }).where(eq(datasetsTable.id, params.data.id));

  const data = parseCSV(dataset.rawData);
  const columnInfo = analyzeColumns(data);
  const summaryStats = computeSummaryStats(data, columnInfo);
  const distributions = computeDistributions(data, columnInfo);
  const correlations = computeCorrelations(data, columnInfo);
  const anomalies = detectAnomalies(data, columnInfo);

  await db.delete(analysisResultsTable).where(eq(analysisResultsTable.datasetId, params.data.id));

  const [result] = await db.insert(analysisResultsTable).values({
    datasetId: params.data.id,
    summaryStats,
    columnInfo,
    distributions,
    correlations,
    anomalies,
  }).returning();

  await db.update(datasetsTable).set({ status: "analyzed" }).where(eq(datasetsTable.id, params.data.id));

  await db.insert(activityTable).values({
    action: "analysis_completed",
    description: `Analysis completed for "${dataset.name}" - ${anomalies.length} anomalies detected`,
  });

  res.json(result);
});

router.get("/datasets/:id/analysis", async (req, res): Promise<void> => {
  const params = GetAnalysisParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [result] = await db.select().from(analysisResultsTable).where(eq(analysisResultsTable.datasetId, params.data.id));
  if (!result) {
    res.status(404).json({ error: "No analysis found for this dataset" });
    return;
  }
  res.json(result);
});

router.post("/datasets/:id/clean", async (req, res): Promise<void> => {
  const params = CleanDatasetParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [dataset] = await db.select().from(datasetsTable).where(eq(datasetsTable.id, params.data.id));
  if (!dataset) {
    res.status(404).json({ error: "Dataset not found" });
    return;
  }

  if (!dataset.rawData) {
    res.status(400).json({ error: "No data available for cleaning" });
    return;
  }

  const data = parseCSV(dataset.rawData);
  const originalRows = data.length;
  const { cleaned, duplicatesRemoved, missingValuesFilled, columnsAffected } = cleanData(data);

  const cleanedCSV = dataToCSV(cleaned);
  await db.update(datasetsTable).set({
    rawData: cleanedCSV,
    rowCount: cleaned.length,
  }).where(eq(datasetsTable.id, params.data.id));

  await db.insert(activityTable).values({
    action: "data_cleaned",
    description: `Data cleaned for "${dataset.name}" - ${duplicatesRemoved} duplicates removed, ${missingValuesFilled} missing values filled`,
  });

  res.json({
    originalRows,
    cleanedRows: cleaned.length,
    duplicatesRemoved,
    missingValuesFilled,
    columnsAffected,
  });
});

export default router;
