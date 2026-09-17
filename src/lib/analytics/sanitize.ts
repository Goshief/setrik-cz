const MAX_STRING = 400;
const MAX_ARRAY = 20;
const MAX_KEYS = 32;
const MAX_DEPTH = 3;

export type SanitizedProperties = Record<string, unknown>;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function clipString(value: string): string {
  return value.length > MAX_STRING ? value.slice(0, MAX_STRING) : value;
}

const SEARCH_PROPERTY_KEYS = new Set([
  "query",
  "search_query",
  "searchquery",
  "search_query_normalized",
]);

function isSearchPropertyKey(key: string): boolean {
  return SEARCH_PROPERTY_KEYS.has(key.toLowerCase());
}

function isReferrerPropertyKey(key: string): boolean {
  const lower = key.toLowerCase();
  return (
    lower === "referrer" ||
    lower === "referer" ||
    lower === "initial_referrer" ||
    lower === "initialreferrer"
  );
}

function keyLooksSensitive(key: string): boolean {
  const trimmed = key.trim();
  if (!trimmed) return true;
  if (
    /^(password|passwd|pwd|token|access_token|refresh_token|id_token|authorization|cookie|cookies|set-cookie|secret|service_role|api[_-]?key|credit[_-]?card|card[_-]?number|cvv|ssn|ip|ip_address|client_ip|user[_-]?agent|ua|email|phone|telefon)$/i.test(
      trimmed,
    )
  ) {
    return true;
  }
  return /(password|token|secret|cookie|authorization|service.?role|credit.?card|user.?agent)/i.test(
    trimmed,
  );
}

function sanitizeValue(value: unknown, depth: number): unknown {
  if (value == null) return null;
  if (typeof value === "string") return clipString(value);
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "boolean") return value;
  if (depth >= MAX_DEPTH) return null;
  if (Array.isArray(value)) {
    return value.slice(0, MAX_ARRAY).map((item) => sanitizeValue(item, depth + 1));
  }
  if (isPlainObject(value)) {
    return sanitizeProperties(value, depth + 1);
  }
  return null;
}

export function sanitizeProperties(
  input: unknown,
  depth = 0,
): SanitizedProperties {
  if (!isPlainObject(input)) return {};
  const out: SanitizedProperties = {};
  let keys = 0;
  for (const [rawKey, rawValue] of Object.entries(input)) {
    if (keys >= MAX_KEYS) break;
    const key = rawKey.trim().slice(0, 64);
    if (!key || keyLooksSensitive(key) || isSearchPropertyKey(key)) continue;
    if (isReferrerPropertyKey(key)) {
      const referrer = sanitizeReferrer(rawValue);
      if (!referrer) continue;
      out[key] = referrer;
      keys += 1;
      continue;
    }
    const sanitized = sanitizeValue(rawValue, depth);
    if (sanitized === undefined) continue;
    out[key] = sanitized;
    keys += 1;
  }
  return out;
}

export function clipText(value: unknown, max = 300): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

export function clipId(value: unknown, max = 80): string | null {
  return clipText(value, max);
}

/** Remove common direct identifiers from free-form search text before storage. */
export function sanitizeSearchText(value: unknown): string | null {
  const clipped = clipText(value, 200);
  if (!clipped) return null;
  return clipped
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email]")
    .replace(/(?:\+?\d[\s().-]*){9,}/g, "[phone]");
}

/** Persist origin + path only. Query strings and fragments can carry share/auth tokens. */
export function sanitizeReferrer(value: unknown): string | null {
  const clipped = clipText(value, 400);
  if (!clipped) return null;
  try {
    if (/^https?:\/\//i.test(clipped)) {
      const url = new URL(clipped);
      return `${url.origin}${url.pathname}`.slice(0, 400);
    }
  } catch {
    /* fall through */
  }
  return clipText(clipped.split("#")[0]?.split("?")[0], 400);
}

export function dropSearchPropertyKeys(properties: SanitizedProperties): SanitizedProperties {
  const out: SanitizedProperties = {};
  for (const [key, value] of Object.entries(properties)) {
    if (isSearchPropertyKey(key)) continue;
    out[key] = value;
  }
  return out;
}
