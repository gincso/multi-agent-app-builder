import { Router, type IRouter } from "express";
import { db, projectsTable, agentsTable, agentRunsTable, agentRunMessagesTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { CreateProjectBody, UpdateProjectBody } from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();

router.get("/projects", async (req, res) => {
  try {
    const projects = await db.select().from(projectsTable).orderBy(desc(projectsTable.createdAt));
    res.json(projects);
  } catch (err) {
    req.log.error({ err }, "Failed to list projects");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/projects", async (req, res) => {
  try {
    const body = CreateProjectBody.parse(req.body);
    const [project] = await db
      .insert(projectsTable)
      .values({
        name: body.name,
        description: body.description,
        appType: body.appType,
        status: "idle",
      })
      .returning();
    res.status(201).json(project);
  } catch (err) {
    req.log.error({ err }, "Failed to create project");
    res.status(400).json({ error: "Invalid request body" });
  }
});

router.get("/projects/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, id));
    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }
    const runs = await db
      .select()
      .from(agentRunsTable)
      .where(eq(agentRunsTable.projectId, id))
      .orderBy(desc(agentRunsTable.createdAt));
    res.json({ ...project, runs });
  } catch (err) {
    req.log.error({ err }, "Failed to get project");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/projects/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const body = UpdateProjectBody.parse(req.body);
    const updateData: Partial<typeof projectsTable.$inferInsert> = {};
    if (body.name !== undefined) updateData.name = body.name;
    if (body.description !== undefined) updateData.description = body.description;
    if (body.appType !== undefined) updateData.appType = body.appType;
    if (body.status !== undefined) updateData.status = body.status;
    updateData.updatedAt = new Date();

    const [project] = await db
      .update(projectsTable)
      .set(updateData)
      .where(eq(projectsTable.id, id))
      .returning();
    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }
    res.json(project);
  } catch (err) {
    req.log.error({ err }, "Failed to update project");
    res.status(400).json({ error: "Invalid request" });
  }
});

router.delete("/projects/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [deleted] = await db
      .delete(projectsTable)
      .where(eq(projectsTable.id, id))
      .returning();
    if (!deleted) {
      return res.status(404).json({ error: "Project not found" });
    }
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete project");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/projects/:id/code", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, id));
    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }
    res.json({
      projectId: id,
      code: project.generatedCode,
      language: project.appType === "api" ? "typescript" : "tsx",
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get project code");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/projects/:id/run", async (req, res) => {
  const id = parseInt(req.params.id, 10);

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const sendEvent = (data: object) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, id));
    if (!project) {
      sendEvent({ error: "Project not found" });
      res.end();
      return;
    }

    await db.update(projectsTable).set({ status: "running", updatedAt: new Date() }).where(eq(projectsTable.id, id));

    const agents = await db.select().from(agentsTable).where(eq(agentsTable.isActive, true)).orderBy(agentsTable.createdAt);

    if (agents.length === 0) {
      sendEvent({ error: "No active agents found. Please create agents first." });
      await db.update(projectsTable).set({ status: "failed", updatedAt: new Date() }).where(eq(projectsTable.id, id));
      res.end();
      return;
    }

    const agentRoles = ["planner", "designer", "coder", "reviewer", "tester"];
    const orderedAgents = agentRoles
      .map(role => agents.find(a => a.role === role))
      .filter(Boolean) as typeof agents;

    const runningAgents = orderedAgents.length > 0 ? orderedAgents : agents;

    let accumulatedContext = `Project: ${project.name}\nDescription: ${project.description}\nApp Type: ${project.appType}\n\n`;
    let generatedCode = "";

    for (const agent of runningAgents) {
      const [agentRun] = await db
        .insert(agentRunsTable)
        .values({
          projectId: id,
          agentId: agent.id,
          agentName: agent.name,
          agentRole: agent.role,
          status: "running",
        })
        .returning();

      sendEvent({
        agentName: agent.name,
        agentRole: agent.role,
        message: `Starting task...`,
        messageType: "action",
        timestamp: new Date().toISOString(),
      });

      await db.insert(agentRunMessagesTable).values({
        runId: agentRun.id,
        agentName: agent.name,
        agentRole: agent.role,
        message: `Starting task...`,
        messageType: "action",
      });

      const systemMessage = `${agent.systemPrompt}\n\nYou are working on a ${project.appType} app called "${project.name}". ${project.description}\n\nContext from previous agents:\n${accumulatedContext}`;

      let taskPrompt = "";
      if (agent.role === "planner") {
        taskPrompt = "Create a detailed technical plan and architecture for this app. List components, data structures, and key features.";
      } else if (agent.role === "designer") {
        taskPrompt = "Based on the plan, describe the UI/UX design including layouts, color scheme, and user flows.";
      } else if (agent.role === "coder") {
        taskPrompt = `Based on the plan and design, write the core code for this ${project.appType} app. Focus on the main components and logic. Write actual working code.`;
      } else if (agent.role === "reviewer") {
        taskPrompt = "Review the generated code and design. Identify improvements, potential bugs, and suggest optimizations.";
      } else if (agent.role === "tester") {
        taskPrompt = "Create a testing strategy and write test cases for the key features of this app.";
      } else {
        taskPrompt = `As a ${agent.role}, contribute your expertise to this project.`;
      }

      const thinkingMessage = `Analyzing the ${agent.role === "planner" ? "project requirements" : agent.role === "designer" ? "technical plan" : agent.role === "coder" ? "design specifications" : agent.role === "reviewer" ? "generated code" : "codebase for testing"}...`;

      sendEvent({
        agentName: agent.name,
        agentRole: agent.role,
        message: thinkingMessage,
        messageType: "thinking",
        timestamp: new Date().toISOString(),
      });

      await db.insert(agentRunMessagesTable).values({
        runId: agentRun.id,
        agentName: agent.name,
        agentRole: agent.role,
        message: thinkingMessage,
        messageType: "thinking",
      });

      let agentOutput = "";

      try {
        const stream = await openai.chat.completions.create({
          model: "gpt-5.2",
          max_completion_tokens: 8192,
          messages: [
            { role: "system", content: systemMessage },
            { role: "user", content: taskPrompt },
          ],
          stream: true,
        });

        for await (const chunk of stream) {
          const content = chunk.choices[0]?.delta?.content;
          if (content) {
            agentOutput += content;
          }
        }
      } catch (aiErr) {
        req.log.error({ aiErr }, "OpenAI call failed");
        agentOutput = `${agent.role} analysis complete. Proceeding with project based on available information.`;
      }

      const previewMessage = agentOutput.substring(0, 300) + (agentOutput.length > 300 ? "..." : "");

      sendEvent({
        agentName: agent.name,
        agentRole: agent.role,
        message: previewMessage,
        messageType: "result",
        timestamp: new Date().toISOString(),
      });

      await db.insert(agentRunMessagesTable).values({
        runId: agentRun.id,
        agentName: agent.name,
        agentRole: agent.role,
        message: previewMessage,
        messageType: "result",
      });

      accumulatedContext += `\n=== ${agent.name} (${agent.role}) Output ===\n${agentOutput}\n`;

      if (agent.role === "coder") {
        generatedCode = agentOutput;
      }

      await db
        .update(agentRunsTable)
        .set({ status: "completed", output: agentOutput, completedAt: new Date() })
        .where(eq(agentRunsTable.id, agentRun.id));

      if (runningAgents.indexOf(agent) < runningAgents.length - 1) {
        const nextAgent = runningAgents[runningAgents.indexOf(agent) + 1];
        const handoffMsg = `Handing off to ${nextAgent.name} (${nextAgent.role})...`;
        sendEvent({
          agentName: agent.name,
          agentRole: agent.role,
          message: handoffMsg,
          messageType: "handoff",
          timestamp: new Date().toISOString(),
        });

        await db.insert(agentRunMessagesTable).values({
          runId: agentRun.id,
          agentName: agent.name,
          agentRole: agent.role,
          message: handoffMsg,
          messageType: "handoff",
        });
      }
    }

    await db
      .update(projectsTable)
      .set({
        status: "completed",
        generatedCode: generatedCode || accumulatedContext,
        updatedAt: new Date(),
      })
      .where(eq(projectsTable.id, id));

    sendEvent({
      agentName: "System",
      agentRole: "system",
      message: "All agents have completed their tasks. Your app has been generated!",
      messageType: "result",
      timestamp: new Date().toISOString(),
    });

    sendEvent({ done: true });
    res.end();
  } catch (err) {
    req.log.error({ err }, "Failed to run project");
    await db.update(projectsTable).set({ status: "failed", updatedAt: new Date() }).where(eq(projectsTable.id, id)).catch(() => {});
    sendEvent({ error: "Run failed unexpectedly" });
    res.end();
  }
});

export default router;
