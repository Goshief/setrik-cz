import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getServerUserSafe } from "@/lib/supabase/authServer";
import { hasSupabaseBrowserSessionCookie } from "@/lib/admin-guard";
import {
  MAX_RUNTIME_EVENTS_BODY_BYTES,
  parseRuntimeEventsPayload,
} from "@/lib/analytics/parsePayload";
import { persistRuntimeEvents } from "@/lib/analytics/ingest";
import {
  consumeRuntimeEventsBudget,
  runtimeEventsRateKey,
} from "@/lib/analytics/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
};

function fail(status: number, code: string, message: string): NextResponse {
  return NextResponse.json(
    { ok: false, error: { code, message } },
    { status, headers: NO_STORE },
  );
}

async function optionalAuthenticatedUserId(request: Request): Promise<string | null> {
  if (!hasSupabaseBrowserSessionCookie(request)) return null;
  try {
    const supabase = await createServerSupabaseClient();
    const { user } = await getServerUserSafe(supabase, 800);
    return user?.id ?? null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const requestUrl = new URL(request.url);
    const origin = request.headers.get("origin");
    const fetchSite = request.headers.get("sec-fetch-site");
    if (
      (origin && origin !== requestUrl.origin) ||
      (fetchSite && fetchSite !== "same-origin" && fetchSite !== "same-site")
    ) {
      return fail(403, "FORBIDDEN", "Cross-site event ingest is not allowed.");
    }
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().startsWith("application/json")) {
      return fail(415, "UNSUPPORTED_MEDIA_TYPE", "Expected application/json.");
    }

    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > MAX_RUNTIME_EVENTS_BODY_BYTES) {
      return fail(413, "PAYLOAD_TOO_LARGE", "Payload is too large.");
    }

    const raw = await request.text();
    const bodyBytes = new TextEncoder().encode(raw).byteLength;
    if (bodyBytes > MAX_RUNTIME_EVENTS_BODY_BYTES) {
      return fail(413, "PAYLOAD_TOO_LARGE", "Payload is too large.");
    }

    let json: unknown = null;
    try {
      json = raw ? JSON.parse(raw) : null;
    } catch {
      return fail(400, "VALIDATION_ERROR", "Invalid JSON body.");
    }

    const parsed = parseRuntimeEventsPayload(json, bodyBytes);
    if (!parsed.ok) {
      const status = parsed.code === "PAYLOAD_TOO_LARGE" ? 413 : 400;
      return fail(status, parsed.code, parsed.message);
    }

    const anonymousId = parsed.events[0]?.anonymousId ?? null;
    const budget = consumeRuntimeEventsBudget(
      runtimeEventsRateKey(request, anonymousId),
      parsed.events.length,
    );
    if (!budget.allowed) {
      return NextResponse.json(
        { ok: false, error: { code: "RATE_LIMITED", message: "Too many events." } },
        {
          status: 429,
          headers: { ...NO_STORE, "Retry-After": String(budget.retryAfterSec) },
        },
      );
    }

    const authenticatedUserId = await optionalAuthenticatedUserId(request);
    const lastPathname = parsed.events[parsed.events.length - 1]?.pathname ?? null;
    const persisted = await persistRuntimeEvents({
      events: parsed.events,
      session: parsed.session,
      userAgent: request.headers.get("user-agent"),
      country: request.headers.get("cf-ipcountry"),
      region: request.headers.get("cf-region") ?? request.headers.get("cf-region-code"),
      authenticatedUserId,
      lastPathname,
    });

    return NextResponse.json(
      {
        ok: true,
        data: {
          accepted: persisted.accepted,
          rejected: parsed.rejected.length,
          configured: persisted.configured,
        },
      },
      { status: 200, headers: NO_STORE },
    );
  } catch {
    return fail(503, "SERVICE_UNAVAILABLE", "Event ingest is temporarily unavailable.");
  }
}
