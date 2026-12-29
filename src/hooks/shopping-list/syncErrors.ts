import type { createBrowserSupabaseClient } from "@/lib/supabase/browser";

export type ShoppingSyncOperation =
  | "auth_user"
  | "select"
  | "merge_insert"
  | "merge_update"
  | "insert"
  | "update"
  | "delete"
  | "initial_sync";

const loggedShoppingSyncErrors = new Set<string>();

export function errorRecord(error: unknown): Record<string, unknown> {
  return error && typeof error === "object"
    ? (error as Record<string, unknown>)
    : {};
}

function normalizedCause(cause: unknown): unknown {
  if (cause == null) return null;
  if (cause instanceof Error) {
    const record = errorRecord(cause);
    return {
      name: cause.name || null,
      message: cause.message || null,
      code: record.code ?? null,
      status: record.status ?? record.statusCode ?? null,
    };
  }
  if (typeof cause === "object") {
    const record = errorRecord(cause);
    return {
      name: record.name ?? null,
      message: record.message ?? null,
      code: record.code ?? null,
      status: record.status ?? record.statusCode ?? null,
    };
  }
  return cause;
}

export function shoppingSyncErrorFields(
  operation: ShoppingSyncOperation,
  listKey: string,
  error: unknown,
) {
  const wrapper = errorRecord(error);
  const directError = wrapper.error ?? error;
  const details = errorRecord(directError);
  const message =
    details.message ??
    wrapper.message ??
    (directError instanceof Error
      ? directError.message
      : typeof directError === "string" || typeof directError === "number"
        ? String(directError)
        : "Unknown Supabase error");
  const status =
    details.status ??
    details.statusCode ??
    wrapper.status ??
    wrapper.statusCode ??
    null;
  return {
    operation: (details.operation as ShoppingSyncOperation | undefined) ?? operation,
    listKey: String(details.listKey ?? listKey),
    message: String(message || "Unknown Supabase error"),
    code: details.code ?? wrapper.code ?? null,
    details: details.details ?? null,
    hint: details.hint ?? null,
    status,
    statusCode: details.statusCode ?? wrapper.statusCode ?? status,
    name:
      details.name ??
      (directError instanceof Error ? directError.name : null) ??
      null,
    cause: normalizedCause(details.cause ?? wrapper.cause),
  };
}

type SupabaseResponse<T> = {
  data?: T;
  error?: unknown;
  status?: number;
  statusText?: string;
};

export function supabaseResponseData<T>(response: SupabaseResponse<T>): T | null {
  if (response.error != null) {
    const direct = errorRecord(response.error);
    throw {
      ...direct,
      message:
        direct.message ??
        (response.error instanceof Error ? response.error.message : null),
      name:
        direct.name ??
        (response.error instanceof Error ? response.error.name : null),
      cause:
        direct.cause ??
        (response.error instanceof Error ? response.error.cause : null),
      status: direct.status ?? direct.statusCode ?? response.status ?? null,
      statusCode: direct.statusCode ?? direct.status ?? response.status ?? null,
    };
  }
  return response.data ?? null;
}

export async function authenticatedUserId(
  supabase: ReturnType<typeof createBrowserSupabaseClient>,
  expectedUserId: string,
): Promise<string> {
  const response = await supabase.auth.getUser();
  let data: { user: { id: string } | null } | null;
  try {
    data = supabaseResponseData<{ user: { id: string } | null }>(response);
  } catch (error) {
    throw {
      ...errorRecord(error),
      operation: "auth_user",
      cause: error,
    };
  }
  const userId = data?.user?.id;
  if (!userId) {
    throw {
      operation: "auth_user",
      name: "ShoppingSyncAuthError",
      code: "SHOPPING_SYNC_AUTH_REQUIRED",
      message: "Přihlášení pro synchronizaci seznamu už není platné.",
      status: 401,
      hint: "Přihlaste se znovu a opakujte synchronizaci.",
    };
  }
  if (userId !== expectedUserId) {
    throw {
      operation: "auth_user",
      name: "ShoppingSyncAuthError",
      code: "SHOPPING_SYNC_USER_MISMATCH",
      message: "Aktivní uživatel se během synchronizace změnil.",
      status: 409,
      details: `expected=${expectedUserId}; actual=${userId}`,
    };
  }
  return userId;
}

export function logShoppingSyncError(
  operation: ShoppingSyncOperation,
  listKey: string,
  error: unknown,
): void {
  if (process.env.NODE_ENV !== "development") return;
  const fields = shoppingSyncErrorFields(operation, listKey, error);
  const fingerprint = JSON.stringify(fields);
  if (loggedShoppingSyncErrors.has(fingerprint)) return;
  loggedShoppingSyncErrors.add(fingerprint);
  if (loggedShoppingSyncErrors.size > 100) {
    const oldest = loggedShoppingSyncErrors.values().next().value;
    if (oldest) loggedShoppingSyncErrors.delete(oldest);
  }
  console.error("[setrik-shopping-sync] Supabase operation failed", fields);
}

export type ShoppingSyncIssue = ReturnType<typeof shoppingSyncErrorFields>;

export type ShoppingSyncTask = {
  operation: ShoppingSyncOperation;
  listKey: string;
  run: () => Promise<void>;
  rollback?: () => void;
  reapply?: () => void;
};
