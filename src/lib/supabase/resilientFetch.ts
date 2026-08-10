/**
 * Bounded fetch for Supabase admin/e2e calls — avoids hung requests and surfaces
 * transport failures as retryable errors without unbounded internal retries.
 */
export function createResilientFetch(timeoutMs = 25_000): typeof fetch {
  return async (input, init) => {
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
      return await fetch(input, {
        ...init,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
      if (upstream) {
        upstream.removeEventListener("abort", onUpstreamAbort);
      }
    }
  };
}
