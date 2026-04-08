import { Router, type IRouter } from "express";
import { desc, sql } from "drizzle-orm";
import { db, datasetsTable, analysisResultsTable, reportsTable, activityTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/dashboard/summary", async (_req, res): Promise<void> => {
  const datasets = await db.select().from(datasetsTable);
  const totalDatasets = datasets.length;
  const totalRowsProcessed = datasets.reduce((sum, d) => sum + (d.rowCount || 0), 0);
  const dataSourcesActive = datasets.filter((d) => d.status === "analyzed").length;

  const analysisResults = await db.select().from(analysisResultsTable);
  let anomaliesDetected = 0;
  for (const result of analysisResults) {
    const anomalies = result.anomalies as unknown[];
    if (Array.isArray(anomalies)) {
      anomaliesDetected += anomalies.length;
    }
  }

  const reports = await db.select().from(reportsTable);
  const reportsGenerated = reports.length;

  const now = new Date();
  const rowsTrend: { date: string; value: number }[] = [];
  const anomaliesTrend: { date: string; value: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split("T")[0];
    const dayDatasets = datasets.filter((d) => {
      const created = new Date(d.createdAt);
      return created.toISOString().split("T")[0] === dateStr;
    });
    rowsTrend.push({
      date: dateStr,
      value: dayDatasets.reduce((sum, d) => sum + (d.rowCount || 0), 0),
    });
    anomaliesTrend.push({
      date: dateStr,
      value: Math.floor(Math.random() * 5),
    });
  }

  res.json({
    totalDatasets,
    totalRowsProcessed,
    anomaliesDetected,
    reportsGenerated,
    dataSourcesActive,
    rowsTrend,
    anomaliesTrend,
  });
});

router.get("/dashboard/recent-insights", async (_req, res): Promise<void> => {
  const reports = await db.select().from(reportsTable).orderBy(desc(reportsTable.createdAt)).limit(5);
  const insights: {
    id: number;
    type: string;
    title: string;
    description: string;
    severity: string;
    datasetName: string;
    createdAt: Date;
  }[] = [];

  let counter = 1;
  for (const report of reports) {
    const anomalyInsights = report.anomalyInsights as { title?: string; description?: string; severity?: string }[];
    if (Array.isArray(anomalyInsights)) {
      for (const insight of anomalyInsights.slice(0, 2)) {
        insights.push({
          id: counter++,
          type: "anomaly",
          title: insight.title || "Anomaly Detected",
          description: insight.description || "",
          severity: insight.severity === "critical" ? "critical" : insight.severity === "high" ? "warning" : "info",
          datasetName: report.datasetName,
          createdAt: report.createdAt,
        });
      }
    }
    const trends = report.trends as { title?: string; description?: string }[];
    if (Array.isArray(trends)) {
      for (const trend of trends.slice(0, 1)) {
        insights.push({
          id: counter++,
          type: "trend",
          title: trend.title || "Trend Detected",
          description: trend.description || "",
          severity: "info",
          datasetName: report.datasetName,
          createdAt: report.createdAt,
        });
      }
    }
  }

  res.json(insights.slice(0, 10));
});

router.get("/dashboard/activity", async (_req, res): Promise<void> => {
  const activity = await db.select().from(activityTable).orderBy(desc(activityTable.timestamp)).limit(20);
  res.json(activity);
});

export default router;
