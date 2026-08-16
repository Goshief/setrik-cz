const DEVELOPMENT_ORIGIN = "http://localhost:3000";
const PRODUCTION_ORIGIN = "https://setrik.cz";

type SiteEnvironment = Partial<NodeJS.ProcessEnv>;

function parseOrigin(value: string | undefined, addHttps = false): string | null {
  const candidate = value?.trim();
  if (!candidate) return null;

  try {
    const url = new URL(
      addHttps && !candidate.includes("://") ? `https://${candidate}` : candidate,
    );
    return url.protocol === "http:" || url.protocol === "https:" ? url.origin : null;
  } catch {
    return null;
  }
}

export function siteOrigin(env: SiteEnvironment = process.env): string {
  const vercelOrigin = parseOrigin(env.VERCEL_URL, true);

  // Preview deployments must never inherit the production canonical URL.
  if (env.VERCEL_ENV === "preview" && vercelOrigin) return vercelOrigin;

  const configuredOrigin = parseOrigin(env.NEXT_PUBLIC_SITE_URL);
  if (configuredOrigin) return configuredOrigin;
  if (vercelOrigin) return vercelOrigin;

  return env.NODE_ENV === "production" ? PRODUCTION_ORIGIN : DEVELOPMENT_ORIGIN;
}

export function isIndexableProductionSite(env: SiteEnvironment = process.env): boolean {
  return env.VERCEL_ENV !== "preview" && siteOrigin(env) === PRODUCTION_ORIGIN;
}
