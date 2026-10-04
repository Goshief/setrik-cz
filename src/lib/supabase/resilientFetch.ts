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
export function createResilientFetch(timeoutMs = 25_000): typeof fetch {
  const CIRCUIT_COOLDOWN_MS = 60_000;
  // Isolate each upstream resource: a slow public catalog must not block
  // admin_users, CMS, Storage, or unrelated RPCs on the same client.
  const circuits = new Map<string, number>();

  return async (input, init) => {
    if (isStoppedSupabaseUrl(requestUrl(input))) {
      return stoppedProjectResponse();
    }

    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    const isRead = method === "GET" || method === "HEAD";
    const url = new URL(requestUrl(input));
    const circuitKey = `${url.origin}${url.pathname}`;

    if (isRead && Date.now() < (circuits.get(circuitKey) ?? 0)) {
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

      if (isRead) {
        if (response.status >= 500) {
          openCircuit();
        } else {
          circuits.delete(circuitKey);
        }
      }

      return response;
    } catch (error) {
      // Caller cancellation is not an upstream failure.
      if (isRead && !upstream?.aborted) openCircuit();
      throw error;
    } finally {
      clearTimeout(timeout);
      if (upstream) {
        upstream.removeEventListener("abort", onUpstreamAbort);
      }
    }

    function openCircuit() {
      const now = Date.now();
      for (const [key, until] of circuits) {
        if (until <= now) circuits.delete(key);
      }
      if (circuits.size >= 512) circuits.delete(circuits.keys().next().value!);
      circuits.set(circuitKey, now + CIRCUIT_COOLDOWN_MS);
    }
  };
}
