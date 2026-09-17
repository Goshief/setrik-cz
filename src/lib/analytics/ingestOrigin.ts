import { siteOrigin } from "@/lib/siteUrl";

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

function parseOrigin(value: string | null | undefined): URL | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url;
  } catch {
    return null;
  }
}

function normalizeHostname(hostname: string): string {
  return hostname.replace(/^\[|\]$/g, "").toLowerCase();
}

function hostFromForwarded(request: Request): string | null {
  const forwarded =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!forwarded) return null;
  return forwarded.split(",")[0]?.trim() || null;
}

function requestOrigins(request: Request): Set<string> {
  const origins = new Set<string>();
  const add = (value: string | null | undefined) => {
    const parsed = parseOrigin(value);
    if (parsed) origins.add(parsed.origin);
  };

  add(request.url);
  add(siteOrigin());
  add(process.env.NEXT_PUBLIC_SITE_URL);

  const host = hostFromForwarded(request);
  if (host) {
    const proto =
      request.headers.get("x-forwarded-proto") ?? parseOrigin(request.url)?.protocol.replace(":", "") ?? "https";
    add(`${proto}://${host}`);
  }
  return origins;
}

function loopbackCompatible(origin: URL, allowed: Set<string>): boolean {
  if (!LOOPBACK_HOSTS.has(normalizeHostname(origin.hostname))) return false;
  for (const candidate of allowed) {
    const parsed = parseOrigin(candidate);
    if (!parsed) continue;
    if (
      LOOPBACK_HOSTS.has(normalizeHostname(parsed.hostname)) &&
      parsed.port === origin.port &&
      parsed.protocol === origin.protocol
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Same-site ingest only. Compare Origin against the public Host / site origin,
 * not just `request.url`, because local dual-stack and Cloudflare edge URLs
 * can differ from the browser origin.
 */
export function isAllowedIngestRequest(request: Request): boolean {
  const fetchSite = (request.headers.get("sec-fetch-site") ?? "").toLowerCase();
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "same-site" && fetchSite !== "none") {
    return false;
  }

  const origin = parseOrigin(request.headers.get("origin"));
  if (!origin) {
    return true;
  }

  const allowed = requestOrigins(request);
  if (allowed.has(origin.origin)) return true;
  return loopbackCompatible(origin, allowed);
}
