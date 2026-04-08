import { Router, type IRouter } from "express";
import { desc } from "drizzle-orm";
import { db, onboardingProfilesTable } from "@workspace/db";
import { SaveOnboardingBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/onboarding", async (_req, res): Promise<void> => {
  const [profile] = await db.select().from(onboardingProfilesTable).orderBy(desc(onboardingProfilesTable.createdAt)).limit(1);
  if (!profile) {
    res.status(404).json({ error: "No onboarding profile found" });
    return;
  }
  res.json(profile);
});

router.post("/onboarding", async (req, res): Promise<void> => {
  const parsed = SaveOnboardingBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [profile] = await db.insert(onboardingProfilesTable).values({
    industry: parsed.data.industry,
    companySize: parsed.data.companySize,
    dataGoals: parsed.data.dataGoals,
    completed: true,
  }).returning();

  res.json(profile);
});

export default router;
