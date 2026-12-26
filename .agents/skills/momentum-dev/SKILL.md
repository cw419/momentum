---
name: momentum-dev
description: >-
  Start, stop, and inspect the local Momentum Vite development server, and
  follow Momentum's day-to-day build, architecture, and shipping workflow. Use
  when starting/stopping the local app (http://127.0.0.1:5173/), checking dev
  server status, or preparing a Momentum change for shipping.
---

# Momentum Dev

## Local Development Server

Momentum runs its web dev server on `http://127.0.0.1:5173/` via Vite.

- **Start (foreground / daemon)**: `./start_momentum.command` (equivalent to `npm run dev -- --host 127.0.0.1`)
- **Stop**: `./stop_momentum.command` (stops any Vite / `npm run dev` listener on port `5173`)
- **Check if running**: `lsof -nP -iTCP:5173 -sTCP:LISTEN`
- **Production build & preview**: `npm run build` then `npm run preview`

## Architecture & Coding Guardrails

Follow the three-layer architecture defined in `AGENTS.md`:

1. **UI Layer (`src/components/`, `src/app/`)**: Presentational views + Container/View split (`*Container.tsx` / `*View.tsx`). Never import Supabase or concrete storage adapters directly.
2. **Domain Layer (`src/hooks/domains/`, `src/services/`)**: Business logic and state transitions via `useStorage()` and `src/storage/ports.ts`.
3. **Infrastructure Layer (`src/storage/`, `src/infra/storage/supabase/`)**: `MomentumStorage` contract, `SupabaseStorage` implementation, and mappers. Device-local UI preferences stay in `src/utils/local-preferences/`.

Key discipline checks:

- Branch explicitly on `Chain.type` (`UnitChain | GroupChain`) to preserve union safety.
- Use `logger` (`src/utils/logger.ts`), `toast` (`src/utils/toast.ts`), `normalizeUnknownError()`, and `src/utils/env.ts` (`isDev`, `isProd`, `isTest`, `isNonProd`).
- Avoid `as any`, `console.*`, `alert()`, and functions with cognitive complexity > 15.

## Fast Quality & Shipping Workflow

1. Run targeted checks while iterating:
   - `npm run typecheck`
   - `npm run lint`
   - `npm test` (CI smoke suite) or `npx vitest run <path>`
2. For behavior or UI changes, run the `verify` skill (`.agents/skills/verify/SKILL.md`) before shipping.
3. Update `CHANGELOG.md` under `Unreleased` for user-visible changes and review relevant docs per `docs/guides/change-management.md`.
4. Stage only intended files (never `.env*`, generated reports, or `supabase/.temp/`) on a feature branch (never `main`/`master`).
5. Ship automatically on feature/staging branches (e.g. `new-feature-branch`)
   once tests, build, and `CHANGELOG.md` updates pass — no extra confirmation
   needed before pushing to the staging branch (never auto-merge/push to
   `main`/`master` or run remote `supabase db push` without user approval):

   ```bash
   npm run ship -- --design-reviewed "type: concise summary"
   ```
