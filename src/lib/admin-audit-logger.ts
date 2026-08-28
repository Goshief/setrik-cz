/**
 * Admin Audit Logger Service
 *
 * Access logging (existing) plus mutation records with actor / action /
 * entity / before / after stored in `details` so production inserts keep
 * working without a schema rewrite.
 *
 * Never persist secrets, tokens, or passwords.
 */

import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export interface AdminAuditEntry {
  endpoint: string;
  method: string;
  status: number;
  correlation_id: string;
  user_id?: string;
  admin_username?: string;
  source_ip?: string;
  user_agent?: string;
  response_ms?: number;
  error_message?: string;
  details?: Record<string, unknown>;
}

export interface AdminMutationAuditEntry {
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  metadata?: Record<string, unknown>;
  endpoint?: string;
  method?: string;
  correlationId?: string;
}

let auditLogger: typeof _logAdminAccess | null = null;
let auditTableUnavailable = false;
let auditTableWarningPrinted = false;

const SECRET_KEY = /password|secret|token|authorization|cookie|apikey|api_key|service_role|private_key/i;

export function sanitizeAuditValue(value: unknown, depth = 0): unknown {
  if (depth > 4) return "[truncated]";
  if (value == null) return value;
  if (typeof value === "string") {
    return value.length > 2000 ? `${value.slice(0, 2000)}…` : value;
  }
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) return value.slice(0, 40).map((item) => sanitizeAuditValue(item, depth + 1));
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SECRET_KEY.test(key) ? "[REDACTED]" : sanitizeAuditValue(nested, depth + 1);
    }
    return out;
  }
  return String(value);
}

async function auditClient() {
  try {
    return getSupabaseAdmin();
  } catch {
    /* cookie fallback for environments without a constructed service-role client */
  }
  try {
    return await createServerSupabaseClient();
  } catch {
    return null;
  }
}

function markUnavailable(message: string) {
  const missingTable =
    message.includes("Could not find the table 'public.admin_audit_log'") ||
    message.includes("relation \"admin_audit_log\" does not exist");
  if (!missingTable) return false;
  auditTableUnavailable = true;
  if (!auditTableWarningPrinted) {
    auditTableWarningPrinted = true;
    console.warn(
      "[AdminAudit] admin_audit_log table not available; audit logging disabled until table exists.",
    );
  }
  return true;
}

async function _logAdminAccess(entry: AdminAuditEntry) {
  try {
    if (auditTableUnavailable) return;
    const supabase = await auditClient();
    if (!supabase) return;
    const { error } = await supabase.from("admin_audit_log").insert({
      user_id: entry.user_id,
      admin_username: entry.admin_username,
      endpoint: entry.endpoint,
      method: entry.method,
      http_status: entry.status,
      source_ip: entry.source_ip,
      user_agent: entry.user_agent,
      correlation_id: entry.correlation_id,
      response_ms: entry.response_ms,
      error_message: entry.error_message,
      details: entry.details ? sanitizeAuditValue(entry.details) : entry.details,
    });

    if (error) {
      const message = String(error.message ?? "");
      if (markUnavailable(message)) return;
      console.error("[AdminAudit] Failed to log access:", error.message);
    }
  } catch (e) {
    console.error("[AdminAudit] Logger crashed:", e);
  }
}

async function _logAdminMutation(entry: AdminMutationAuditEntry) {
  try {
    if (auditTableUnavailable) return;
    const supabase = await auditClient();
    if (!supabase) return;
    const details = sanitizeAuditValue({
      kind: "mutation",
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      before: entry.before ?? null,
      after: entry.after ?? null,
      metadata: entry.metadata ?? {},
    });
    const { error } = await supabase.from("admin_audit_log").insert({
      user_id: entry.actorId ?? undefined,
      admin_username: entry.actorEmail ?? undefined,
      endpoint: entry.endpoint ?? `mutation:${entry.entityType}`,
      method: entry.method ?? "POST",
      http_status: 200,
      correlation_id: entry.correlationId ?? `mutation-${Date.now()}`,
      details,
    });
    if (error) {
      const message = String(error.message ?? "");
      if (markUnavailable(message)) return;
      console.error("[AdminAudit] Failed to log mutation:", error.message);
    }
  } catch (e) {
    console.error("[AdminAudit] Mutation logger crashed:", e);
  }
}

export const AdminAuditLog = {
  async logAccess(entry: AdminAuditEntry) {
    if (!auditLogger) {
      auditLogger = _logAdminAccess;
    }
    return auditLogger(entry);
  },
  async logMutation(entry: AdminMutationAuditEntry) {
    return _logAdminMutation(entry);
  },
};

export function generateCorrelationId(): string {
  return `admin-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

export function extractRequestMetadata(request: Request) {
  return {
    source_ip: request.headers.get("x-forwarded-for") || "unknown",
    user_agent: request.headers.get("user-agent") || "unknown",
  };
}

export function sanitizeErrorMessage(error: unknown): string {
  if (!error) return "Unknown error";

  if (typeof error === "string") {
    return error.substring(0, 200);
  }

  if (error && typeof error === "object" && "message" in error) {
    let msg = String((error as { message?: unknown }).message ?? "");
    msg = msg.replace(/password/gi, "[REDACTED]");
    msg = msg.replace(/secret/gi, "[REDACTED]");
    msg = msg.replace(/token/gi, "[REDACTED]");
    msg = msg.replace(/key/gi, "[REDACTED]");
    return msg.substring(0, 200);
  }

  return "Internal error";
}
