import { Router, type IRouter } from "express";
import { db, agentsTable, projectsTable, agentRunsTable } from "@workspace/db";
import { eq, count } from "drizzle-orm";

const router: IRouter = Router();

router.get("/dashboard/stats", async (req, res) => {
  try {
    const [totalAgentsResult] = await db.select({ count: count() }).from(agentsTable);
    const [activeAgentsResult] = await db.select({ count: count() }).from(agentsTable).where(eq(agentsTable.isActive, true));
    const [totalProjectsResult] = await db.select({ count: count() }).from(projectsTable);
    const [completedProjectsResult] = await db.select({ count: count() }).from(projectsTable).where(eq(projectsTable.status, "completed"));
    const [runningProjectsResult] = await db.select({ count: count() }).from(projectsTable).where(eq(projectsTable.status, "running"));
    const [totalRunsResult] = await db.select({ count: count() }).from(agentRunsTable);

    res.json({
      totalAgents: Number(totalAgentsResult.count),
      activeAgents: Number(activeAgentsResult.count),
      totalProjects: Number(totalProjectsResult.count),
      completedProjects: Number(completedProjectsResult.count),
      runningProjects: Number(runningProjectsResult.count),
      totalRuns: Number(totalRunsResult.count),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get dashboard stats");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
