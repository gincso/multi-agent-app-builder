import { Router, type IRouter } from "express";
import healthRouter from "./health";
import agentsRouter from "./agents";
import projectsRouter from "./projects";
import agentRunsRouter from "./agent-runs";
import dashboardRouter from "./dashboard";
import openaiRouter from "./openai/index";

const router: IRouter = Router();

router.use(healthRouter);
router.use(agentsRouter);
router.use(projectsRouter);
router.use(agentRunsRouter);
router.use(dashboardRouter);
router.use(openaiRouter);

export default router;
