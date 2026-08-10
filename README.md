# setrik.cz

setrik.cz is a Czech shopping and promotion web application. It imports and normalizes retailer offers, presents searchable product cards and offer details, supports shopping lists and price-oriented planning, and includes an authenticated administration area for editorial overrides, content, media, and offer presentation.

## Technology

- Next.js 16 App Router, React 19, and TypeScript
- Tailwind CSS and Radix UI components
- Supabase for PostgreSQL, Auth, Storage, and server-side data access
- Vitest for automated tests and ESLint for static checks
- Vercel-compatible production build and deployment

The repository contains the deployed web application. The ignored `parser/` directory contains separate experimental workspaces and is not part of the deployed setrik.cz application.

## Requirements

- Node.js 20 or newer
- npm
- A Supabase project with the required schema
- A Vercel project or another Node.js hosting environment for deployment

## Installation

```powershell
npm ci
Copy-Item .env.example .env.local
```

Fill `.env.local` with values from your own Supabase and deployment environments. Never commit `.env.local`.

## Local development

```powershell
npm run dev
```

Open http://localhost:3000. On Windows, `run-dev.cmd` is also available.

## Quality checks

```powershell
npm run build
npm run lint
npm test
```

Useful additional commands:

- `npm run test:watch` - run Vitest in watch mode.
- `npm run verify:classify` - verify import classification without database writes.
- `npm run import:sample` - run the sample import workflow.
- `npm run backfill:offers-raw -- --dry-run` - preview the database backfill. Do not run it without `--dry-run` unless a database write was explicitly requested.

## Environment variables

See `.env.example` for the complete template.

Required for normal application use:

- `NEXT_PUBLIC_SUPABASE_URL`
- One of `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY` or `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Required only for privileged server operations:

- `SUPABASE_SERVICE_ROLE_KEY`
- `IMPORT_SECRET`
- `ADMIN_EMAIL_ALLOWLIST` when the emergency administrative allowlist is intentionally enabled

Optional runtime and diagnostic switches are documented in `.env.example`.

Variables prefixed with `NEXT_PUBLIC_` are exposed to browsers. Never put a service-role key, import secret, password, or other secret in a public variable.

## Database

Supabase SQL files are stored in `sql/`. Review and apply them in numeric order as required by the target environment. Existing migration files may describe already-applied production state; do not rewrite them casually. Auth, RLS, admin access, storage policies, and service-role usage require an explicit security review.

## Deployment

The project is designed for Vercel:

1. Connect the private GitHub repository to a Vercel project.
2. Configure production and preview environment variables in Vercel; do not upload local env files.
3. Apply the required SQL migrations to the matching Supabase project.
4. Use `npm run build` as the production build command.
5. Verify `/api/health`, authentication callbacks, admin access, and key public routes after deployment.

The local `.vercel/` link is intentionally ignored because it contains machine/project-specific metadata.

More detailed product, authentication, Supabase, and operational notes are available in `docs/`.
