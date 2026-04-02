import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { agentsTable } from "./agents";
import { projectsTable } from "./projects";

export const agentRunsTable = pgTable("agent_runs", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projectsTable.id, { onDelete: "cascade" }),
  agentId: integer("agent_id").notNull().references(() => agentsTable.id),
  agentName: text("agent_name").notNull(),
  agentRole: text("agent_role").notNull(),
  status: text("status").notNull().default("pending"),
  output: text("output"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  completedAt: timestamp("completed_at"),
});

export const agentRunMessagesTable = pgTable("agent_run_messages", {
  id: serial("id").primaryKey(),
  runId: integer("run_id").notNull().references(() => agentRunsTable.id, { onDelete: "cascade" }),
  agentName: text("agent_name").notNull(),
  agentRole: text("agent_role").notNull(),
  message: text("message").notNull(),
  messageType: text("message_type").notNull().default("action"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertAgentRunSchema = createInsertSchema(agentRunsTable).omit({ id: true, createdAt: true });
export type InsertAgentRun = z.infer<typeof insertAgentRunSchema>;
export type AgentRun = typeof agentRunsTable.$inferSelect;

export const insertAgentRunMessageSchema = createInsertSchema(agentRunMessagesTable).omit({ id: true, createdAt: true });
export type InsertAgentRunMessage = z.infer<typeof insertAgentRunMessageSchema>;
export type AgentRunMessage = typeof agentRunMessagesTable.$inferSelect;
