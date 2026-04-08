import { pgTable, text, serial, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const onboardingProfilesTable = pgTable("onboarding_profiles", {
  id: serial("id").primaryKey(),
  industry: text("industry").notNull(),
  companySize: text("company_size").notNull(),
  dataGoals: jsonb("data_goals").notNull().default([]),
  completed: boolean("completed").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertOnboardingSchema = createInsertSchema(onboardingProfilesTable).omit({ id: true, createdAt: true });
export type InsertOnboarding = z.infer<typeof insertOnboardingSchema>;
export type OnboardingProfile = typeof onboardingProfilesTable.$inferSelect;
