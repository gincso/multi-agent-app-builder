import { Router, type IRouter } from "express";
import { db, agentRunsTable, agentRunMessagesTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/agent-runs", async (req, res) => {
  try {
    const runs = await db
      .select()
      .from(agentRunsTable)
      .orderBy(desc(agentRunsTable.createdAt))
      .limit(50);
    res.json(runs);
  } catch (err) {
    req.log.error({ err }, "Failed to list agent runs");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/agent-runs/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [run] = await db.select().from(agentRunsTable).where(eq(agentRunsTable.id, id));
    if (!run) {
      return res.status(404).json({ error: "Agent run not found" });
    }
    const messages = await db
      .select()
      .from(agentRunMessagesTable)
      .where(eq(agentRunMessagesTable.runId, id))
      .orderBy(agentRunMessagesTable.createdAt);
    res.json({ ...run, messages });
  } catch (err) {
    req.log.error({ err }, "Failed to get agent run");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
