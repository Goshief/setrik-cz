export function adminErrorMessage(body: unknown, fallback: string): string {
  if (!body || typeof body !== "object") return fallback;
  const error = (body as { error?: unknown }).error;
  if (typeof error === "string" && error.trim()) return error;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return fallback;
}

export function isAdminOkPayload(body: unknown): body is { ok: true; data: unknown } {
  return Boolean(body && typeof body === "object" && (body as { ok?: unknown }).ok === true);
}
