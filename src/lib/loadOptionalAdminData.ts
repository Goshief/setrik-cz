/** Optional workspace data must not bring down the authenticated admin shell. */
export async function loadOptionalAdminData<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch {
    // Do not send raw database errors or private payloads to the browser/logs.
    console.error("[admin] editor data unavailable");
    return null;
  }
}
