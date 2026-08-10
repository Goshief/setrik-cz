/**
 * Next může předat `searchParams` jako Promise; v některých situacích její `await`
 * teoreticky nikdy nedoběhne → prohlížeč nekonečně načítá bez HTML.
 * Fail-open: po timeoutu vrátíme prázdný objekt (stránka se vykreslí bez query).
 */
export async function awaitSearchParamsSafe(
  searchParams:
    | Promise<Record<string, string | string[] | undefined>>
    | undefined,
  timeoutMs = 5000,
): Promise<Record<string, string | string[] | undefined>> {
  if (!searchParams) return {};
  try {
    return await Promise.race([
      searchParams,
      new Promise<never>((_, reject) => {
        setTimeout(() => {
          reject(new Error(`searchParams timeout (${timeoutMs}ms)`));
        }, timeoutMs);
      }),
    ]);
  } catch (e) {
    if (process.env.NODE_ENV === "development") {
      console.warn("[awaitSearchParamsSafe]", e);
    }
    return {};
  }
}
