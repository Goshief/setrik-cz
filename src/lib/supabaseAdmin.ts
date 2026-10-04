import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createResilientFetch } from "@/lib/supabase/resilientFetch";
import {
  getSupabaseServiceRoleKeyFromEnv,
  getSupabaseUrlFromEnv,
} from "./supabaseEnv";

let adminClient: SupabaseClient | null = null;
const DEFAULT_ADMIN_FETCH_TIMEOUT_MS = 6_000;

function adminFetchTimeoutMs(): number {
  const raw = process.env.SUPABASE_ADMIN_FETCH_TIMEOUT_MS?.trim();
  if (!raw) return DEFAULT_ADMIN_FETCH_TIMEOUT_MS;
  const configured = Number(raw);
  if (!Number.isFinite(configured) || configured <= 0) return DEFAULT_ADMIN_FETCH_TIMEOUT_MS;
  return Math.min(20_000, Math.max(1_500, Math.trunc(configured)));
}

const RECOVERY_READ_PATHS = [
  "/rest/v1/editorial_runtime_events",
  "/rest/v1/content_entries",
  "/rest/v1/leaflet_documents",
] as const;

const RECOVERY_WRITE_PATHS = [
  "/rest/v1/editorial_runtime_events",
  "/rest/v1/promo_badge_events",
  "/rest/v1/business_audit_events",
] as const;

function shouldShedRecoveryWrite(input: RequestInfo | URL, init?: RequestInit): boolean {
  if (process.env.SUPABASE_SHED_TELEMETRY_WRITES === "0") return false;
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  if (method === "GET" || method === "HEAD") return false;
  const rawUrl = input instanceof Request ? input.url : String(input);
  return RECOVERY_WRITE_PATHS.some((path) => rawUrl.includes(path));
}

function shouldShedRecoveryRead(input: RequestInfo | URL, init?: RequestInit): boolean {
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  if (method !== "GET" && method !== "HEAD") return false;

  const rawUrl = input instanceof Request ? input.url : String(input);

  // Runtime history remains shed by default because it was the dominant DB hotspot.
  if (
    rawUrl.includes("/rest/v1/editorial_runtime_events") &&
    process.env.SUPABASE_SHED_VIEWER_HISTORY !== "0"
  ) {
    return true;
  }

  // CMS content and leaflets are essential admin data. Recovery shedding is
  // explicit, and a shed read must be reported as unavailable, never empty.
  if (process.env.SUPABASE_SHED_RECOVERY_READS !== "1") return false;
  return RECOVERY_READ_PATHS.slice(1).some((path) => rawUrl.includes(path));
}

/** Decode JWT payload (no signature verification) — used only to reject anon/publishable keys. */
function decodeJwtPayload(key: string): { role?: string } | null {
  const parts = key.trim().split(".");
  if (parts.length !== 3) return null;
  try {
    const b64 = parts[1]?.replace(/-/g, "+")?.replace(/_/g, "/") ?? "";
    const padded = b64.padEnd(Math.ceil(b64.length / 4) * 4, "=");
    const json = Buffer.from(padded, "base64").toString("utf8");
    return JSON.parse(json) as { role?: string };
  } catch {
    return null;
  }
}

/** Thrown when `SUPABASE_SERVICE_ROLE_KEY` is set but is not a service_role JWT (e.g. anon key pasted by mistake). */
export class InvalidSupabaseServiceRoleKeyError extends Error {
  readonly code = "INVALID_SERVICE_ROLE_JWT" as const;
  constructor(message: string) {
    super(message);
    this.name = "InvalidSupabaseServiceRoleKeyError";
  }
}

/**
 * Ensures the configured secret is a Supabase **service_role** JWT.
 * If the anon/publishable key is pasted into SUPABASE_SERVICE_ROLE_KEY, PostgREST uses role `anon`
 * and queries like `admin_users` fail with "permission denied" under RLS — same symptom as using the user client.
 */
export function assertSupabaseServiceRoleJwt(key: string): void {
  const payload = decodeJwtPayload(key);
  if (!payload?.role) return;
  if (payload.role !== "service_role") {
    throw new InvalidSupabaseServiceRoleKeyError(
      "SUPABASE_SERVICE_ROLE_KEY must be the service_role JWT from Supabase (Settings → API). The configured key has role \"" +
        payload.role +
        "\" (often the anon key was pasted by mistake); admin_users lookups will hit RLS.",
    );
  }
}

export function getSupabaseAdmin(): SupabaseClient {
  const supabaseUrl = getSupabaseUrlFromEnv();
  const serviceRoleKey = getSupabaseServiceRoleKeyFromEnv();

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Supabase admin klient není nakonfigurován: chybí NEXT_PUBLIC_SUPABASE_URL/SUPABASE_URL nebo SUPABASE_SERVICE_ROLE_KEY v .env.local.",
    );
  }

  assertSupabaseServiceRoleJwt(serviceRoleKey);

  if (!adminClient) {
    const resilientFetch = createResilientFetch(adminFetchTimeoutMs());
    adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
      global: {
        fetch: (input, init) => {
          if (shouldShedRecoveryWrite(input, init)) {
            return Promise.resolve(
              new Response("[]", {
                status: 200,
                headers: {
                  "content-type": "application/json; charset=utf-8",
                  "content-range": "0-0/0",
                },
              }),
            );
          }
          if (shouldShedRecoveryRead(input, init)) {
            const rawUrl = input instanceof Request ? input.url : String(input);
            if (RECOVERY_READ_PATHS.slice(1).some((path) => rawUrl.includes(path))) {
              return Promise.resolve(new Response(JSON.stringify({
                code: "SUPABASE_RECOVERY_READ_SHED",
                message: "CMS read temporarily unavailable during recovery",
              }), { status: 503, headers: { "content-type": "application/json; charset=utf-8" } }));
            }
            return Promise.resolve(
              new Response("[]", {
                status: 200,
                headers: {
                  "content-type": "application/json; charset=utf-8",
                  "content-range": "0-0/0",
                },
              }),
            );
          }
          return resilientFetch(input, {
            ...init,
            cache: "no-store",
          });
        },
      },
    });
  }

  return adminClient;
}
