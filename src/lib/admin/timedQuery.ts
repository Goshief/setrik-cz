import "server-only";

const SLOW_MS = 800;

export async function timedAdminQuery<T>(
  name: string,
  run: () => T,
  slowMs = SLOW_MS,
): Promise<Awaited<T>> {
  const started = Date.now();
  try {
    return await run();
  } finally {
    const ms = Date.now() - started;
    if (ms >= slowMs) {
      console.warn(
        JSON.stringify({
          type: "admin_slow_query",
          name,
          ms,
        }),
      );
    }
  }
}
