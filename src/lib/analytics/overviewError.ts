/** Admin analytics APIs return `{ error: { code, message } }`, not a string. */
export function analyticsOverviewErrorMessage(error: unknown): string {
  if (typeof error === "string" && error.trim()) return error;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return "Přehled analytiky se nepodařilo načíst.";
}
