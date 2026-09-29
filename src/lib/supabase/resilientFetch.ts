import { isStoppedSupabaseUrl } from "@/lib/productionTrafficStop";

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

function stoppedProjectResponse(): Response {
  return new Response(
    JSON.stringify({
      message: "Traffic to the exhausted Supabase project is stopped",
      code: "SUPABASE_PROJECT_TRAFFIC_STOPPED",
    }),
    {
      status: 503,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "retry-after": "3600",
      },
    },
  );
}

/**
 * Bounded fetch for Supabase calls. In addition to a hard timeout, repeated
 * read failures open a short circuit so an unhealthy database is not hammered
 * by a thundering herd of identical GET/HEAD requests.
 *
 * Writes are never short-circuited here: they still get the bounded timeout so
 * callers can decide whether and how to retry them safely.
 */
export function createResilientFetch(
  timeoutMs = 25_000,
  options: { circuitUnauthorizedReads?: boolean } = {},
): typeof fetch {
  const FAILURE_THRESHOLD = 1;
  const CIRCUIT_COOLDOWN_MS = 60_000;
  let consecutiveReadFailures = 0;
  let circuitOpenUntil = 0;
  // Only the server service-role client enables this. A repeated 401/403 cannot
  // recover within one render, and each attempt creates gateway and DB logs.
  const unauthorizedReadUntil = new Map<string, number>();

  return async (input, init) => {
    if (isStoppedSupabaseUrl(requestUrl(input))) {
      return stoppedProjectResponse();
    }

    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    const isRead = method === "GET" || method === "HEAD";
    const readPath = options.circuitUnauthorizedReads && isRead
      ? new URL(requestUrl(input)).pathname
      : null;
    if (readPath && Date.now() < (unauthorizedReadUntil.get(readPath) ?? 0)) {
      return new Response(
        JSON.stringify({ message: "Supabase authorization circuit open", code: "SUPABASE_AUTH_CIRCUIT_OPEN" }),
        { status: 401, headers: { "content-type": "application/json; charset=utf-8", "retry-after": "60" } },
      );
    }

    if (isRead && Date.now() < circuitOpenUntil) {
      return new Response(
        JSON.stringify({
          message: "Supabase read circuit open",
          code: "SUPABASE_READ_CIRCUIT_OPEN",
        }),
        {
          status: 503,
          headers: {
            "content-type": "application/json; charset=utf-8",
            "retry-after": "60",
          },
        },
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    const upstream = init?.signal;
    const onUpstreamAbort = () => controller.abort();
    if (upstream) {
      if (upstream.aborted) {
        clearTimeout(timeout);
        controller.abort();
      } else {
        upstream.addEventListener("abort", onUpstreamAbort, { once: true });
      }
    }

    try {
      const response = await fetch(input, {
        ...init,
        signal: controller.signal,
      });

      if (readPath) {
        if (response.status === 401 || response.status === 403) {
          unauthorizedReadUntil.set(readPath, Date.now() + CIRCUIT_COOLDOWN_MS);
        } else {
          unauthorizedReadUntil.delete(readPath);
        }
      }

      if (isRead) {
        if (response.status >= 500) {
          consecutiveReadFailures += 1;
          if (consecutiveReadFailures >= FAILURE_THRESHOLD) {
            circuitOpenUntil = Date.now() + CIRCUIT_COOLDOWN_MS;
          }
        } else {
          consecutiveReadFailures = 0;
          circuitOpenUntil = 0;
        }
      }

      return response;
    } catch (error) {
      if (isRead) {
        consecutiveReadFailures += 1;
        if (consecutiveReadFailures >= FAILURE_THRESHOLD) {
          circuitOpenUntil = Date.now() + CIRCUIT_COOLDOWN_MS;
        }
      }
      throw error;
    } finally {
      clearTimeout(timeout);
      if (upstream) {
        upstream.removeEventListener("abort", onUpstreamAbort);
      }
    }
  };
}
