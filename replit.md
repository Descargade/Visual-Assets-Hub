# Workspace

## Overview

AI-powered frontend code generator. Users describe a webpage in natural language and the AI generates clean, separated HTML, CSS, and JavaScript code in a VS Code-style interface.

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
- **AI**: OpenAI via Replit AI Integrations (gpt-5.4, streaming SSE)
- **Frontend**: React + Vite + Tailwind CSS
- **Syntax highlighting**: highlight.js

## Artifacts

- `artifacts/code-gen` — React + Vite frontend at `/`
- `artifacts/api-server` — Express API server at `/api`

## Key Features

- AI code generation via SSE streaming (POST `/api/codegen/generate`)
- Code history stored in PostgreSQL (`code_generations` table)
- HTML/CSS/JS split view with syntax highlighting
- Live preview via sandboxed iframe
- Dark/light mode toggle

## Database Schema

- `code_generations` — stores prompt, html, css, js, createdAt

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
