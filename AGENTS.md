# AGENTS.md

## Scope

This repository is the deployed setrik.cz web application (Šetřík). Keep changes focused, preserve unrelated user work, and do not treat ignored experimental workspaces as production source.

Local ports: Šetřík runs on **http://localhost:3000** (`npm run dev` in this root). The ignored `parser/leaflet-review-app` is a separate Next app (typically port **3001**) and is outside this repository’s deployable scope—do not treat it as part of setrik.cz unless the user explicitly asks.

## Project map

- `src/app/` - Next.js App Router pages and API routes.
- `src/components/` - reusable UI and administration components.
- `src/lib/` - data access, Supabase integration, offer normalization, editorial logic, ranking, and domain services.
- `src/domain/` - domain-specific models and calculations.
- `sql/` - ordered Supabase/PostgreSQL schema and policy changes.
- `scripts/` - development, build, import, verification, and backfill utilities.
- `public/` and `product-types/` - public and product image assets.
- `docs/` - architecture, operations, rollout, and manual test notes.
- `parser/` - ignored separate experimental workspaces; not deployed with this app.

## Commands

Use Node.js 20+ and install exactly from the lockfile:

```powershell
npm ci
npm run dev
npm run build
npm run lint
npm test
```

Run a focused test while iterating:

```powershell
npx vitest run path/to/file.test.ts
```

Use `npm run verify:classify` for read-only import classification checks. Backfill and import commands can write to Supabase; prefer `--dry-run` and never run a write without explicit authorization.

## Testing expectations

- Add or update a focused Vitest test for behavior changes.
- Run the focused test first, then `npm run lint`, `npm test`, and `npm run build` when risk and time permit.
- Report pre-existing failures separately; do not perform unrelated cleanup merely to make a check green.
- Database changes require a read-only verification query or an isolated test environment where possible.

## Safe-change rules

- Never read secret values into chat, logs, commits, snapshots, or test fixtures.
- Never commit `.env*` except the sanitized `.env.example`.
- Keep service-role credentials server-only. Never move them into `NEXT_PUBLIC_*` variables.
- Preserve RLS and authorization boundaries. Authentication is not authorization.
- Do not overwrite unrelated work in a dirty worktree.
- Use targeted staging; inspect `git diff --cached` and scan staged content before committing.
- Do not commit logs, caches, `.next/`, `node_modules/`, coverage, editor state, Vercel linkage, database dumps, private keys, or certificates.
- Avoid destructive Git commands and force pushes.

## Protected areas

Do not change these without an explicit request and proportionate verification:

- Existing files in `sql/`, especially RLS, Auth, admin, trigger, and storage policies.
- `src/lib/admin-guard.ts`, Supabase service-role setup, authentication callbacks, and authorization checks.
- Import, normalization, price-history, and backfill behavior in `scripts/`, `src/lib/`, and import API routes.
- Production deployment configuration, domain redirects, and Vercel/Supabase project linkage.
- Product image catalogs and large generated/media assets.
- The ignored `parser/` workspaces or any nested repository.

When a schema change is required, add a new ordered migration instead of rewriting an already-applied migration unless the user explicitly requests otherwise.

## Project Intelligence (all tasks)

Before broad exploration, use the read-only index in `scripts/project-intelligence.mjs` as described in `docs/project-intelligence.md`. Prefer `find`, `deps`, targeted diffs and existing evidence over rereading the entire repository. Record outcomes and durable decisions as described there. Do not equate an index cache hit with verified correctness. If the execution environment cannot run the tool, use targeted GitHub reads and disclose the limitation. For design work, verify matching application states against the approved reference before declaring completion; functional tests alone are insufficient. Existing safety and protected-area rules remain authoritative.
