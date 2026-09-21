# Cloudflare Builds first-run check

This documentation-only commit triggers the first Cloudflare Builds run for the existing `setrik-cz` Worker from the `main` branch.

Expected build sequence: install dependencies, lint, tests, TypeScript check, Next.js build, OpenNext Cloudflare build, then deploy via Wrangler only if all build steps succeed.

After the first successful Cloudflare build, verify the deployed version and the production security smoke checks before removing duplicate deployment steps from GitHub Actions. Keep the `setrik-www-redirect` Worker and existing runtime secrets intact.
