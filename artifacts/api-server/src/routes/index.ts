import { Router, type IRouter } from "express";
import healthRouter from "./health";
import datasetsRouter from "./datasets";
import reportsRouter from "./reports";
import dashboardRouter from "./dashboard";
import onboardingRouter from "./onboarding";

const router: IRouter = Router();

router.use(healthRouter);
router.use(datasetsRouter);
router.use(reportsRouter);
router.use(dashboardRouter);
router.use(onboardingRouter);

export default router;
