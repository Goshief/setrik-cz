import { NextResponse } from "next/server";

export type AdminErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "CONFLICT"
  | "NOT_CONFIGURED"
  | "SERVICE_UNAVAILABLE"
  | "INTERNAL_ERROR";

export type AdminErrorBody = {
  code: AdminErrorCode;
  message: string;
};

export type AdminFailPayload = {
  ok: false;
  error: AdminErrorBody;
  correlationId?: string;
};

export type AdminOkPayload<T> = {
  ok: true;
  data: T;
  correlationId?: string;
};

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
  Expires: "0",
} as const;

function mergeHeaders(
  extra?: HeadersInit,
  correlationId?: string,
): Record<string, string> {
  const headers: Record<string, string> = { ...NO_STORE };
  if (correlationId) headers["X-Correlation-Id"] = correlationId;
  if (!extra) return headers;
  if (extra instanceof Headers) {
    extra.forEach((value, key) => {
      headers[key] = value;
    });
    return headers;
  }
  if (Array.isArray(extra)) {
    for (const [key, value] of extra) headers[key] = value;
    return headers;
  }
  return { ...headers, ...extra };
}

export function adminOk<T>(
  data: T,
  init?: { status?: number; correlationId?: string; headers?: HeadersInit },
): NextResponse<AdminOkPayload<T>> {
  return NextResponse.json(
    {
      ok: true,
      data,
      ...(init?.correlationId ? { correlationId: init.correlationId } : {}),
    },
    {
      status: init?.status ?? 200,
      headers: mergeHeaders(init?.headers, init?.correlationId),
    },
  );
}

export function adminFail(
  code: AdminErrorCode,
  message: string,
  init?: { status?: number; correlationId?: string; headers?: HeadersInit },
): NextResponse<AdminFailPayload> {
  const status =
    init?.status ??
    (code === "UNAUTHORIZED"
      ? 401
      : code === "FORBIDDEN"
        ? 403
        : code === "NOT_FOUND"
          ? 404
          : code === "VALIDATION_ERROR"
            ? 400
            : code === "CONFLICT"
              ? 409
              : code === "NOT_CONFIGURED"
                ? 501
                : code === "SERVICE_UNAVAILABLE"
                  ? 503
                  : 500);

  return NextResponse.json(
    {
      ok: false,
      error: { code, message },
      ...(init?.correlationId ? { correlationId: init.correlationId } : {}),
    },
    {
      status,
      headers: mergeHeaders(init?.headers, init?.correlationId),
    },
  );
}

export { adminErrorMessage, isAdminOkPayload } from "@/lib/admin/apiError";

