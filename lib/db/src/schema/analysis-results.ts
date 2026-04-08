import { pgTable, text, serial, integer, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { datasetsTable } from "./datasets";

export const analysisResultsTable = pgTable("analysis_results", {
  id: serial("id").primaryKey(),
  datasetId: integer("dataset_id").notNull().references(() => datasetsTable.id, { onDelete: "cascade" }),
  summaryStats: jsonb("summary_stats").notNull().default({}),
  columnInfo: jsonb("column_info").notNull().default([]),
  distributions: jsonb("distributions").notNull().default({}),
  correlations: jsonb("correlations").notNull().default({}),
  anomalies: jsonb("anomalies").notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertAnalysisResultSchema = createInsertSchema(analysisResultsTable).omit({ id: true, createdAt: true });
export type InsertAnalysisResult = z.infer<typeof insertAnalysisResultSchema>;
export type AnalysisResult = typeof analysisResultsTable.$inferSelect;
