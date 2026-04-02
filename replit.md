# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Multi-Agent App Builder platform where users orchestrate AI agents to build apps.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **AI**: OpenAI via Replit AI Integrations (gpt-5.2)

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server
│   └── agent-builder/      # React + Vite frontend
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   ├── db/                 # Drizzle ORM schema + DB connection
│   ├── integrations-openai-ai-server/ # OpenAI server integration
│   └── integrations-openai-ai-react/  # OpenAI React hooks
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Features

- **Multi-Agent System**: 5 built-in agent roles (Planner, Designer, Coder, Reviewer, Tester)
- **Real-time Streaming**: SSE-based live agent activity feed during project runs
- **Project Management**: Create, manage, and run projects with different app types
- **Agent Management**: Create custom agents with system prompts and roles
- **Code Generation**: Agents collaboratively generate app code using gpt-5.2
- **Dashboard**: Stats overview with activity tracking
- **OpenAI Integration**: Uses Replit AI Integrations (no user API key needed)

## Database Schema

- `agents` — AI agent definitions with roles and system prompts
- `projects` — App projects with status and generated code
- `agent_runs` — Individual agent task executions per project
- `agent_run_messages` — Activity messages from agent runs
- `conversations` / `messages` — OpenAI chat conversation storage

## API Routes

- `GET/POST /api/agents` — List/create agents
- `GET/PATCH/DELETE /api/agents/:id` — Agent operations
- `GET/POST /api/projects` — List/create projects
- `GET/PATCH/DELETE /api/projects/:id` — Project operations
- `POST /api/projects/:id/run` — Run agents (SSE stream)
- `GET /api/projects/:id/code` — Get generated code
- `GET /api/agent-runs` — List recent runs
- `GET /api/dashboard/stats` — Dashboard statistics
- `GET/POST /api/openai/conversations` — OpenAI chat

## Frontend Pages

- `/` or `/dashboard` — Command Center dashboard with stats
- `/agents` — Agent management (CRUD)
- `/projects` — Project management (CRUD)
- `/projects/:id` — Project detail with live agent feed and code output
- `/activity` — Recent agent runs history
