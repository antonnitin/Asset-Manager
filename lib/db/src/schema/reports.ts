import { pgTable, text, serial, integer, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { datasetsTable } from "./datasets";

export const reportsTable = pgTable("reports", {
  id: serial("id").primaryKey(),
  datasetId: integer("dataset_id").notNull().references(() => datasetsTable.id, { onDelete: "cascade" }),
  datasetName: text("dataset_name").notNull(),
  title: text("title").notNull(),
  executiveSummary: text("executive_summary").notNull().default(""),
  trends: jsonb("trends").notNull().default([]),
  anomalyInsights: jsonb("anomaly_insights").notNull().default([]),
  recommendations: jsonb("recommendations").notNull().default([]),
  status: text("status").notNull().default("generating"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertReportSchema = createInsertSchema(reportsTable).omit({ id: true, createdAt: true });
export type InsertReport = z.infer<typeof insertReportSchema>;
export type Report = typeof reportsTable.$inferSelect;
