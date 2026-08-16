const DEVELOPMENT_ORIGIN = "http://localhost:3000";
const PRODUCTION_ORIGIN = "https://setrik.cz";

type SiteEnvironment = Partial<NodeJS.ProcessEnv>;

function parseOrigin(value: string | undefined): string | null {
  const candidate = value?.trim();
  if (!candidate) return null;

  try {
    const url = new URL(candidate);
    return url.protocol === "http:" || url.protocol === "https:" ? url.origin : null;
  } catch {
    return null;
  }
}

export function siteOrigin(env: SiteEnvironment = process.env): string {
  const configuredOrigin = parseOrigin(env.NEXT_PUBLIC_SITE_URL);
  if (configuredOrigin) return configuredOrigin;
  return env.NODE_ENV === "production" ? PRODUCTION_ORIGIN : DEVELOPMENT_ORIGIN;
}

export function isIndexableProductionSite(env: SiteEnvironment = process.env): boolean {
  return siteOrigin(env) === PRODUCTION_ORIGIN;
}