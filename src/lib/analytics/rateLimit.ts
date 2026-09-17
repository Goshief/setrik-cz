const WINDOW_MS = 60_000;
const MAX_EVENTS_PER_WINDOW = 120;
const MAX_KEYS = 20_000;

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

function prune(now: number) {
  if (buckets.size < MAX_KEYS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  if (buckets.size >= MAX_KEYS) {
    buckets.clear();
  }
}

function fnv1a(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

/**
 * In-memory rate limit keyed by hashed client IP only.
 * The raw IP is never persisted. anonymous_id is client-controlled
 * and must not be part of the budget key.
 */
export function runtimeEventsNetworkRateKey(request: Request): string {
  const forwarded =
    request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "";
  const first = forwarded.split(",")[0]?.trim() || "unknown";
  return `h:${fnv1a(first)}`;
}

export function resetRuntimeEventsBudgetForTests(): void {
  buckets.clear();
}

export function consumeRuntimeEventsBudget(
  key: string,
  units: number,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  prune(now);
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: units, resetAt: now + WINDOW_MS });
    return {
      allowed: units <= MAX_EVENTS_PER_WINDOW,
      retryAfterSec: Math.ceil(WINDOW_MS / 1000),
    };
  }
  existing.count += units;
  if (existing.count > MAX_EVENTS_PER_WINDOW) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSec: 0 };
}
