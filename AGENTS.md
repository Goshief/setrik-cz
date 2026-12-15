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

## Project context and evidence

At the start of every Šetřík task, read this file and `project/ledger.json` once. With a checkout, run `node scripts/project-context.mjs find <route-or-path>` before opening implementation files. Use `changed <base> [head]` to isolate revisions and local edits, then inspect only relevant diffs and dependencies. Use `map` for the whole-project summary. Its full index is generated under Git's local metadata, never committed. With GitHub-only access, use the latest CI index artifact when retrievable, then narrowly scoped code search and file diffs. State if the checkout or artifact is unavailable.

Check recorded failures before retrying. Change the failure mechanism or stop with the blocker. Update `project/ledger.json` only for lasting project decisions or reusable failure lessons. Git revisions, PRs and CI runs are the completion history. For a UI or protected change, add an immutable `project/work/<task>.json` record with `task` and exact changed `paths`. Use `approval` and `verification` for protected paths. For UI include `preview`, `approval`, `desktop` and `mobile` evidence references to the rendered implementation for the applicable states. Use real references, never placeholders. Check the deployed result when authorized and record the deployment/verification reference or state the blocker.

Run `node scripts/project-context.mjs check <base> <head>` on a committed diff before merge. CI runs the same check. A successful build alone does not establish visual agreement or an authenticated production flow.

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
