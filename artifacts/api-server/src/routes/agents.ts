import { Router, type IRouter } from "express";
import { db, agentsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateAgentBody, UpdateAgentBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/agents", async (req, res) => {
  try {
    const agents = await db.select().from(agentsTable).orderBy(agentsTable.createdAt);
    res.json(agents);
  } catch (err) {
    req.log.error({ err }, "Failed to list agents");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/agents", async (req, res) => {
  try {
    const body = CreateAgentBody.parse(req.body);
    const [agent] = await db
      .insert(agentsTable)
      .values({
        name: body.name,
        role: body.role,
        description: body.description,
        systemPrompt: body.systemPrompt,
        isActive: true,
      })
      .returning();
    res.status(201).json(agent);
  } catch (err) {
    req.log.error({ err }, "Failed to create agent");
    res.status(400).json({ error: "Invalid request body" });
  }
});

router.get("/agents/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [agent] = await db.select().from(agentsTable).where(eq(agentsTable.id, id));
    if (!agent) {
      return res.status(404).json({ error: "Agent not found" });
    }
    res.json(agent);
  } catch (err) {
    req.log.error({ err }, "Failed to get agent");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/agents/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const body = UpdateAgentBody.parse(req.body);
    const updateData: Partial<typeof agentsTable.$inferInsert> = {};
    if (body.name !== undefined) updateData.name = body.name;
    if (body.role !== undefined) updateData.role = body.role;
    if (body.description !== undefined) updateData.description = body.description;
    if (body.systemPrompt !== undefined) updateData.systemPrompt = body.systemPrompt;
    if (body.isActive !== undefined) updateData.isActive = body.isActive;

    const [agent] = await db
      .update(agentsTable)
      .set(updateData)
      .where(eq(agentsTable.id, id))
      .returning();
    if (!agent) {
      return res.status(404).json({ error: "Agent not found" });
    }
    res.json(agent);
  } catch (err) {
    req.log.error({ err }, "Failed to update agent");
    res.status(400).json({ error: "Invalid request" });
  }
});

router.delete("/agents/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [deleted] = await db
      .delete(agentsTable)
      .where(eq(agentsTable.id, id))
      .returning();
    if (!deleted) {
      return res.status(404).json({ error: "Agent not found" });
    }
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete agent");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
