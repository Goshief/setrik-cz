import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  getSupabaseAdmin,
  InvalidSupabaseServiceRoleKeyError,
} from "@/lib/supabaseAdmin";
import { getServerUserSafe, shouldTreatAsGuest } from "@/lib/supabase/authServer";
import {
  getSupabaseServiceRoleKeyFromEnv,
  getSupabaseUrlFromEnv,
  isSupabaseEnvComplete,
} from "@/lib/supabaseEnv";
import {
  AdminAuditLog,
  generateCorrelationId,
  extractRequestMetadata,
  sanitizeErrorMessage,
} from "@/lib/admin-audit-logger";

type GuardOk = {
  ok: true;
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
  user: {
    id: string;
    email?: string | null;
  };
  correlationId: string;
};

type GuardFail = {
  ok: false;
  response: NextResponse;
  correlationId: string;
};

function shouldBypassAdminInLocalDev() {
  return process.env.NODE_ENV === "development" && process.env.ALLOW_DEV_ADMIN_BYPASS === "true";
}

function runtimeLabel(): string {
  return process.env.NEXT_RUNTIME === "edge" ? "edge" : "nodejs";
}

/**
 * Supabase SSR session cookie (včetně chunků). Bez čtení hodnot — jen přítomnost.
 * Slouží k fail-closed 401 před voláním createServerSupabaseClient u API route.
 */
export function hasSupabaseBrowserSessionCookie(request: Request): boolean {
  const raw = request.headers.get("cookie") ?? "";
  return /\bsb-[^=\s;]+-auth-token(?:\.[0-9]+)?=/i.test(raw);
}

function supabaseUrlHostSafe(): string {
  const url = getSupabaseUrlFromEnv();
  if (!url) return "(missing)";
  try {
    return new URL(url).hostname;
  } catch {
    return "(invalid-url)";
  }
}

export type AdminGuardDenyReason =
  | "no_session"
  | "missing_service_role_key"
  | "invalid_service_role_jwt"
  | "lookup_error"
  | "row_not_found"
  | "rls_or_permission_denied"
  | "wrong_project_possible"
  | "cookie_session_missing"
  | "unknown";

function logGuardLine(message: string, payload: Record<string, unknown>) {
  console.info(`${message} ${JSON.stringify(payload)}`);
}

/**
 * Emergency ops bypass only — set `ADMIN_EMAIL_ALLOWLIST` on the server (comma / semicolon separated).
 * Does **not** replace `admin_users`; use while fixing UUID mismatch or missing rows.
 */
function isEmailAllowlistedForAdmin(email: string | null | undefined): boolean {
  const raw = process.env.ADMIN_EMAIL_ALLOWLIST?.trim();
  if (!raw || !email?.trim()) return false;
  const allowed = new Set(
    raw.split(/[,;]+/).map((s) => s.trim().toLowerCase()).filter(Boolean),
  );
  return allowed.has(email.trim().toLowerCase());
}

function classifyAdminLookupError(
  err: { message?: string; code?: string } | null,
): AdminGuardDenyReason {
  if (!err) return "lookup_error";
  const msg = (err.message ?? "").toLowerCase();
  const code = (err.code ?? "").toLowerCase();
  if (
    msg.includes("permission denied") ||
    msg.includes("rls") ||
    code === "42501" ||
    code === "pgrst301"
  ) {
    return "rls_or_permission_denied";
  }
  if (msg.includes("jwt") || msg.includes("invalid api key") || msg.includes("wrong")) {
    return "wrong_project_possible";
  }
  return "lookup_error";
}

type ResolveOpts = {
  path: string;
};

type ResolveAllow = {
  kind: "allow";
  userSupabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
  adminSupabase: ReturnType<typeof getSupabaseAdmin>;
  user: { id: string; email?: string | null };
};

type ResolveDeny = {
  kind: "deny";
  userSupabase: Awaited<ReturnType<typeof createServerSupabaseClient>> | null;
  user: { id: string; email?: string | null } | null;
  reason: AdminGuardDenyReason;
  /** Present when reason is lookup/rls-related */
  lookupMeta?: {
    code: string;
    message: string;
    source: "service-role";
  };
};

function tryGetSupabaseAdminOrDeny(
  path: string,
  userId: string,
  sessionUser: { id: string; email?: string | null },
  userSupabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  hasServiceRoleKey: boolean,
):
  | { ok: true; adminSupabase: ReturnType<typeof getSupabaseAdmin> }
  | { ok: false; deny: ResolveDeny } {
  if (!hasServiceRoleKey) {
    logGuardLine("[ADMIN_GUARD_DENY]", {
      path,
      reason: "missing_service_role_key",
      userId,
    });
    return {
      ok: false,
      deny: {
        kind: "deny",
        userSupabase,
        user: sessionUser,
        reason: "missing_service_role_key",
      },
    };
  }
  try {
    const adminSupabase = getSupabaseAdmin();
    return { ok: true, adminSupabase };
  } catch (e) {
    const invalidJwt = e instanceof InvalidSupabaseServiceRoleKeyError;
    const msg = e instanceof Error ? e.message : String(e);
    logGuardLine("[ADMIN_GUARD_LOOKUP_ERROR]", {
      path,
      userId,
      errorCode: invalidJwt ? "invalid_service_role_jwt" : "client_init",
      errorMessage: msg.slice(0, 500),
      source: "service-role",
    });
    const reason: AdminGuardDenyReason = invalidJwt
      ? "invalid_service_role_jwt"
      : "missing_service_role_key";
    logGuardLine("[ADMIN_GUARD_DENY]", {
      path,
      reason,
      userId,
    });
    return {
      ok: false,
      deny: {
        kind: "deny",
        userSupabase,
        user: sessionUser,
        reason,
      },
    };
  }
}

/** Exported for unit tests (no redirects). */
export async function evaluateAdminGuardState(
  opts: ResolveOpts,
): Promise<ResolveAllow | ResolveDeny> {
  const path = opts.path;
  const urlHost = supabaseUrlHostSafe();
  const hasServiceRoleKey = Boolean(getSupabaseServiceRoleKeyFromEnv());

  if (!isSupabaseEnvComplete()) {
    logGuardLine("[ADMIN_GUARD_DENY]", {
      path,
      reason: "no_session",
      note: "incomplete_public_supabase_env",
    });
    return {
      kind: "deny",
      userSupabase: null,
      user: null,
      reason: "no_session",
    };
  }

  try {
    const userSupabase = await createServerSupabaseClient();
    const { user, errorMessage } = await getServerUserSafe(userSupabase, 2000);

    const guestish = shouldTreatAsGuest(errorMessage);
    logGuardLine("[ADMIN_GUARD_START]", {
      path,
      hasSessionUser: Boolean(user),
      userId: user?.id ?? null,
      email: user?.email ?? null,
      supabaseUrlHost: urlHost,
      hasServiceRoleKey,
      runtime: runtimeLabel(),
      guestHint: user ? null : guestish ? "guest_or_timeout" : "no_user",
    });

    if (!user) {
      const reason: AdminGuardDenyReason = guestish ? "cookie_session_missing" : "no_session";
      logGuardLine("[ADMIN_GUARD_DENY]", { path, reason, userId: null });
      return { kind: "deny", userSupabase, user: null, reason };
    }

    const userId = typeof user.id === "string" ? user.id.trim() : "";
    if (!userId) {
      logGuardLine("[ADMIN_GUARD_DENY]", { path, reason: "no_session", userId: null });
      return { kind: "deny", userSupabase, user: null, reason: "no_session" };
    }

    const sessionUser = { id: userId, email: user.email ?? null };

    if (shouldBypassAdminInLocalDev()) {
      logGuardLine("[ADMIN_GUARD_ALLOW]", {
        path,
        userId,
        email: sessionUser.email,
        bypass: true,
      });
      const adminSupabase = getSupabaseAdmin();
      return { kind: "allow", userSupabase, adminSupabase, user: sessionUser };
    }

    let rpcSaysAdmin: boolean | null = null;
    try {
      const { data: rpcData, error: rpcErr } = await userSupabase.rpc("is_admin");
      if (rpcErr) {
        logGuardLine("[ADMIN_GUARD_RPC]", {
          path,
          userId,
          ok: false,
          skipped: true,
          code: rpcErr.code ?? null,
          message: (rpcErr.message ?? "").slice(0, 240),
        });
      } else if (typeof rpcData === "boolean") {
        rpcSaysAdmin = rpcData;
        logGuardLine("[ADMIN_GUARD_RPC]", {
          path,
          userId,
          ok: true,
          isAdmin: rpcData,
        });
      }
    } catch (rpcCrash) {
      logGuardLine("[ADMIN_GUARD_RPC]", {
        path,
        userId,
        ok: false,
        skipped: true,
        message: (rpcCrash instanceof Error ? rpcCrash.message : String(rpcCrash)).slice(
          0,
          240,
        ),
      });
    }

    if (rpcSaysAdmin === true) {
      const sr = tryGetSupabaseAdminOrDeny(
        path,
        userId,
        sessionUser,
        userSupabase,
        hasServiceRoleKey,
      );
      if (!sr.ok) {
        return sr.deny;
      }
      logGuardLine("[ADMIN_GUARD_LOOKUP_OK]", {
        path,
        userId,
        found: true,
        rowCount: 1,
        via: "rpc_is_admin",
      });
      logGuardLine("[ADMIN_GUARD_ALLOW]", {
        path,
        userId,
        email: sessionUser.email,
        via: "rpc_is_admin",
      });
      return {
        kind: "allow",
        userSupabase,
        adminSupabase: sr.adminSupabase,
        user: sessionUser,
      };
    }

    if (!hasServiceRoleKey) {
      logGuardLine("[ADMIN_GUARD_DENY]", {
        path,
        reason: "missing_service_role_key",
        userId,
      });
      return {
        kind: "deny",
        userSupabase,
        user: sessionUser,
        reason: "missing_service_role_key",
      };
    }

    let adminSupabase: ReturnType<typeof getSupabaseAdmin>;
    try {
      /** Server-only service_role client (bypasses RLS). Never use cookie/anon client for this table. */
      adminSupabase = getSupabaseAdmin();
    } catch (e) {
      const invalidJwt = e instanceof InvalidSupabaseServiceRoleKeyError;
      const msg = e instanceof Error ? e.message : String(e);
      logGuardLine("[ADMIN_GUARD_LOOKUP_ERROR]", {
        path,
        userId,
        errorCode: invalidJwt ? "invalid_service_role_jwt" : "client_init",
        errorMessage: msg.slice(0, 500),
        source: "service-role",
      });
      const reason: AdminGuardDenyReason = invalidJwt
        ? "invalid_service_role_jwt"
        : "missing_service_role_key";
      logGuardLine("[ADMIN_GUARD_DENY]", {
        path,
        reason,
        userId,
      });
      return {
        kind: "deny",
        userSupabase,
        user: sessionUser,
        reason,
      };
    }

    const { data: adminRow, error: adminError } = await adminSupabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();

    if (adminError) {
      const reason = classifyAdminLookupError(adminError);
      logGuardLine("[ADMIN_GUARD_LOOKUP_ERROR]", {
        path,
        userId,
        errorCode: adminError.code ?? "unknown",
        errorMessage: (adminError.message ?? "").slice(0, 500),
        source: "service-role",
      });
      logGuardLine("[ADMIN_GUARD_DENY]", { path, reason, userId });
      return {
        kind: "deny",
        userSupabase,
        user: sessionUser,
        reason,
        lookupMeta: {
          code: adminError.code ?? "unknown",
          message: (adminError.message ?? "").slice(0, 500),
          source: "service-role",
        },
      };
    }

    const found = Boolean(adminRow);
    logGuardLine("[ADMIN_GUARD_LOOKUP_OK]", {
      path,
      userId,
      found,
      rowCount: adminRow ? 1 : 0,
      rpcPriorFalse: rpcSaysAdmin === false ? true : undefined,
      srFallback: rpcSaysAdmin === false && found ? true : undefined,
    });

    if (!found) {
      if (isEmailAllowlistedForAdmin(sessionUser.email)) {
        logGuardLine("[ADMIN_GUARD_LOOKUP_OK]", {
          path,
          userId,
          found: true,
          rowCount: 1,
          via: "ADMIN_EMAIL_ALLOWLIST",
        });
        logGuardLine("[ADMIN_GUARD_ALLOW]", {
          path,
          userId,
          email: sessionUser.email,
          via: "ADMIN_EMAIL_ALLOWLIST",
        });
        return {
          kind: "allow",
          userSupabase,
          adminSupabase,
          user: sessionUser,
        };
      }
      logGuardLine("[ADMIN_GUARD_DENY]", {
        path,
        reason: "row_not_found",
        userId,
      });
      return {
        kind: "deny",
        userSupabase,
        user: sessionUser,
        reason: "row_not_found",
      };
    }

    logGuardLine("[ADMIN_GUARD_ALLOW]", {
      path,
      userId,
      email: sessionUser.email,
      via: rpcSaysAdmin === false ? "service_role_after_rpc_false" : "service_role",
    });

    return { kind: "allow", userSupabase, adminSupabase, user: sessionUser };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    logGuardLine("[ADMIN_GUARD_LOOKUP_ERROR]", {
      path,
      userId: null,
      errorCode: "unexpected",
      errorMessage: msg.slice(0, 500),
      source: "service-role",
    });
    logGuardLine("[ADMIN_GUARD_DENY]", { path, reason: "unknown", userId: null });
    return {
      kind: "deny",
      userSupabase: null,
      user: null,
      reason: "unknown",
      lookupMeta: {
        code: "unexpected",
        message: msg.slice(0, 500),
        source: "service-role",
      },
    };
  }
}

function configErrorRedirect(loginNext: string, reason: AdminGuardDenyReason) {
  const code =
    reason === "missing_service_role_key" ||
    reason === "invalid_service_role_jwt"
      ? "admin_config"
      : "admin_lookup";
  return `/prihlaseni?error=${code}&next=${encodeURIComponent(loginNext)}`;
}

export async function requireAdminPage(loginNext = "/admin") {
  const resolved = await evaluateAdminGuardState({ path: loginNext });

  if (resolved.kind === "deny") {
    if (!resolved.user) {
      redirect(`/prihlaseni?next=${encodeURIComponent(loginNext)}`);
    }
    if (resolved.reason === "row_not_found") {
      redirect(
        `/prihlaseni?error=forbidden&next=${encodeURIComponent(loginNext)}`,
      );
    }
    redirect(configErrorRedirect(loginNext, resolved.reason));
  }

  return {
    supabase: resolved.adminSupabase,
    user: {
      id: resolved.user.id,
      email: resolved.user.email ?? null,
    },
  };
}

export async function requireAdminApi(
  loginNext = "/admin",
  request?: Request,
): Promise<GuardOk | GuardFail> {
  const correlationId = generateCorrelationId();
  const metadata = request ? extractRequestMetadata(request) : {};
  const endpoint = request?.url?.split("?")[0] || loginNext || "unknown";
  const method = request?.method || "UNKNOWN";
  const path = endpoint;

  try {
    if (request && !hasSupabaseBrowserSessionCookie(request)) {
      const response = NextResponse.json(
        { error: "Unauthorized", correlationId },
        {
          status: 401,
          headers: {
            "Cache-Control": "private, no-store, no-cache, must-revalidate",
            Pragma: "no-cache",
            Expires: "0",
            "X-Correlation-Id": correlationId,
          },
        },
      );
      AdminAuditLog.logAccess({
        endpoint,
        method,
        status: 401,
        correlation_id: correlationId,
        ...metadata,
      }).catch(() => {
        /* silent */
      });
      return { ok: false, response, correlationId };
    }

    const resolved = await evaluateAdminGuardState({ path });

    if (resolved.kind === "deny") {
      if (!resolved.user) {
        const status = resolved.reason === "unknown" ? 503 : 401;
        const response = NextResponse.json(
          {
            error: status === 503 ? "Service error" : "Unauthorized",
            correlationId,
          },
          {
            status,
            headers: {
              "Cache-Control": "private, no-store, no-cache, must-revalidate",
              Pragma: "no-cache",
              Expires: "0",
              "X-Correlation-Id": correlationId,
            },
          },
        );

        AdminAuditLog.logAccess({
          endpoint,
          method,
          status,
          correlation_id: correlationId,
          ...metadata,
        }).catch(() => {
          /* silent */
        });

        return { ok: false, response, correlationId };
      }

      if (
        resolved.reason === "lookup_error" ||
        resolved.reason === "rls_or_permission_denied" ||
        resolved.reason === "wrong_project_possible" ||
        resolved.reason === "missing_service_role_key" ||
        resolved.reason === "invalid_service_role_jwt" ||
        resolved.reason === "unknown"
      ) {
        const response = NextResponse.json(
          {
            error: "Admin verification unavailable",
            correlationId,
            reason: resolved.reason,
          },
          {
            status: 503,
            headers: {
              "Cache-Control": "private, no-store, no-cache, must-revalidate",
              Pragma: "no-cache",
              Expires: "0",
              "X-Correlation-Id": correlationId,
            },
          },
        );

        AdminAuditLog.logAccess({
          endpoint,
          method,
          status: 503,
          correlation_id: correlationId,
          user_id: resolved.user?.id,
          admin_username: resolved.user?.email ?? undefined,
          error_message: resolved.lookupMeta?.message ?? resolved.reason,
          ...metadata,
        }).catch(() => {
          /* silent */
        });

        return { ok: false, response, correlationId };
      }

      // row_not_found → authenticated non-admin
      const response = NextResponse.json(
        {
          error: "Forbidden",
          correlationId,
        },
        {
          status: 403,
          headers: {
            "Cache-Control": "private, no-store, no-cache, must-revalidate",
            Pragma: "no-cache",
            Expires: "0",
            "X-Correlation-Id": correlationId,
          },
        },
      );

      AdminAuditLog.logAccess({
        endpoint,
        method,
        status: 403,
        correlation_id: correlationId,
        user_id: resolved.user!.id,
        admin_username: resolved.user!.email || "unknown",
        ...metadata,
      }).catch(() => {
        /* silent */
      });

      return { ok: false, response, correlationId };
    }

    AdminAuditLog.logAccess({
      endpoint,
      method,
      status: 200,
      correlation_id: correlationId,
      user_id: resolved.user.id,
      admin_username: resolved.user.email || "unknown",
      ...metadata,
    }).catch(() => {
      /* silent */
    });

    return {
      ok: true,
      supabase: resolved.adminSupabase,
      user: {
        id: resolved.user.id,
        email: resolved.user.email ?? null,
      },
      correlationId,
    };
  } catch (e) {
    console.error("[requireAdminApi] guard crashed:", e);

    const response = NextResponse.json(
      {
        error: "Service error",
        correlationId,
      },
      {
        status: 503,
        headers: {
          "Cache-Control": "private, no-store, no-cache, must-revalidate",
          Pragma: "no-cache",
          Expires: "0",
          "X-Correlation-Id": correlationId,
        },
      },
    );

    AdminAuditLog.logAccess({
      endpoint,
      method,
      status: 503,
      correlation_id: correlationId,
      error_message: sanitizeErrorMessage(e),
      ...metadata,
    }).catch(() => {
      /* silent */
    });

    return {
      ok: false,
      response,
      correlationId,
    };
  }
}
