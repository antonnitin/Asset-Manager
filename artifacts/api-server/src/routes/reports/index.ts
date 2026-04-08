import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, datasetsTable, analysisResultsTable, reportsTable, activityTable } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";
import {
  GenerateReportParams,
  GetReportParams,
  DeleteReportParams,
} from "@workspace/api-zod";
import { parseCSV, analyzeColumns, computeSummaryStats, detectAnomalies } from "../../lib/data-analysis";

const router: IRouter = Router();

router.get("/reports", async (_req, res): Promise<void> => {
  const reports = await db.select().from(reportsTable).orderBy(desc(reportsTable.createdAt));
  res.json(reports);
});

router.get("/reports/:id", async (req, res): Promise<void> => {
  const params = GetReportParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [report] = await db.select().from(reportsTable).where(eq(reportsTable.id, params.data.id));
  if (!report) {
    res.status(404).json({ error: "Report not found" });
    return;
  }
  res.json(report);
});

router.delete("/reports/:id", async (req, res): Promise<void> => {
  const params = DeleteReportParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [report] = await db.delete(reportsTable).where(eq(reportsTable.id, params.data.id)).returning();
  if (!report) {
    res.status(404).json({ error: "Report not found" });
    return;
  }
  res.sendStatus(204);
});

router.post("/datasets/:id/generate-report", async (req, res): Promise<void> => {
  const params = GenerateReportParams.safeParse(req.params);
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
    res.status(400).json({ error: "No data available for report generation" });
    return;
  }

  const data = parseCSV(dataset.rawData);
  const columnInfo = analyzeColumns(data);
  const summaryStats = computeSummaryStats(data, columnInfo);
  const anomalies = detectAnomalies(data, columnInfo);

  const dataSummary = {
    datasetName: dataset.name,
    totalRows: data.length,
    totalColumns: columnInfo.length,
    columns: columnInfo.map((c) => ({
      name: c.name,
      type: c.dataType,
      missing: c.missingCount,
      unique: c.uniqueCount,
    })),
    statistics: summaryStats,
    anomalyCount: anomalies.length,
    topAnomalies: anomalies.slice(0, 10).map((a) => ({
      column: a.column,
      value: a.value,
      score: a.score,
      description: a.description,
    })),
  };

  const prompt = `You are a senior business analyst. Analyze this dataset summary and generate a comprehensive business intelligence report.

Dataset: ${JSON.stringify(dataSummary, null, 2)}

Return a JSON object with exactly this structure:
{
  "title": "A descriptive report title",
  "executiveSummary": "2-3 paragraph executive summary of the dataset and key findings",
  "trends": [
    {
      "title": "Trend title",
      "description": "Detailed explanation",
      "direction": "up" | "down" | "stable",
      "magnitude": "low" | "medium" | "high",
      "column": "relevant column name"
    }
  ],
  "anomalyInsights": [
    {
      "title": "Anomaly title",
      "description": "What was detected",
      "severity": "low" | "medium" | "high" | "critical",
      "affectedColumn": "column name",
      "explanation": "Plain-English explanation of why this might be happening"
    }
  ],
  "recommendations": [
    {
      "id": 1,
      "title": "Action item title",
      "description": "Detailed recommendation",
      "priority": "low" | "medium" | "high",
      "category": "Category like Operations, Marketing, Finance, etc.",
      "completed": false
    }
  ]
}

Generate 3-5 trends, 2-4 anomaly insights, and 4-6 recommendations. Be specific and actionable. Return ONLY valid JSON, no markdown.`;

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 8192,
      messages: [{ role: "user", content: prompt }],
    });

    const responseText = completion.choices[0]?.message?.content ?? "{}";
    let parsed;
    try {
      const cleaned = responseText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      parsed = JSON.parse(cleaned);
    } catch {
      parsed = {
        title: `Analysis Report: ${dataset.name}`,
        executiveSummary: "Unable to parse AI response. Please try again.",
        trends: [],
        anomalyInsights: [],
        recommendations: [],
      };
    }

    const [report] = await db.insert(reportsTable).values({
      datasetId: params.data.id,
      datasetName: dataset.name,
      title: parsed.title || `Analysis Report: ${dataset.name}`,
      executiveSummary: parsed.executiveSummary || "",
      trends: parsed.trends || [],
      anomalyInsights: parsed.anomalyInsights || [],
      recommendations: parsed.recommendations || [],
      status: "completed",
    }).returning();

    await db.insert(activityTable).values({
      action: "report_generated",
      description: `AI report generated for "${dataset.name}"`,
    });

    res.status(201).json(report);
  } catch (error) {
    const [report] = await db.insert(reportsTable).values({
      datasetId: params.data.id,
      datasetName: dataset.name,
      title: `Analysis Report: ${dataset.name}`,
      executiveSummary: "Report generation failed. Please try again.",
      trends: [],
      anomalyInsights: [],
      recommendations: [],
      status: "error",
    }).returning();

    res.status(201).json(report);
  }
});

export default router;
