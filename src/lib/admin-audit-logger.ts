/**
 * Admin Audit Logger Service
 * BOD 26 — Runtime compliance tracking
 * 
 * Všechny admin JSON requesty musí být auditovány:
 * - user_id + email
 * - endpoint + method
 * - http_status
 * - source_ip + user_agent
 * - correlation_id (pro request tracing)
 * - latency (ms)
 * - error messages (bezpečně sanitizované)
 */

import { createServerSupabaseClient } from "@/lib/supabase/server";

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

let auditLogger: typeof _logAdminAccess | null = null;
let auditTableUnavailable = false;
let auditTableWarningPrinted = false;

/**
 * Internal logging — safe for server-side only
 */
async function _logAdminAccess(entry: AdminAuditEntry) {
  try {
    if (auditTableUnavailable) return;
    const supabase = await createServerSupabaseClient();

    const { error } = await supabase
      .from("admin_audit_log")
      .insert({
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
        details: entry.details,
      });

    if (error) {
      const message = String(error.message ?? "");
      const missingTable =
        message.includes("Could not find the table 'public.admin_audit_log'") ||
        message.includes("relation \"admin_audit_log\" does not exist");
      if (missingTable) {
        auditTableUnavailable = true;
        if (!auditTableWarningPrinted) {
          auditTableWarningPrinted = true;
          console.warn(
            "[AdminAudit] admin_audit_log table not available; audit logging disabled until table exists.",
          );
        }
        return;
      }
      console.error("[AdminAudit] Failed to log access:", error.message);
    }
  } catch (e) {
    console.error("[AdminAudit] Logger crashed:", e);
  }
}

/**
 * Public API — safe wrapper
 */
export const AdminAuditLog = {
  async logAccess(entry: AdminAuditEntry) {
    if (!auditLogger) {
      auditLogger = _logAdminAccess;
    }
    return auditLogger(entry);
  },
};

/**
 * Generate unique correlation ID per request
 */
export function generateCorrelationId(): string {
  return `admin-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Extract safe metadata from NextRequest
 */
export function extractRequestMetadata(request: Request) {
  return {
    source_ip: request.headers.get("x-forwarded-for") || "unknown",
    user_agent: request.headers.get("user-agent") || "unknown",
  };
}

/**
 * Sanitize error messages — NO internal data leak
 */
export function sanitizeErrorMessage(error: unknown): string {
  if (!error) return "Unknown error";
  
  if (typeof error === "string") {
    return error.substring(0, 200); // cap at 200 chars
  }

  if (error && typeof error === "object" && "message" in error) {
    // Remove sensitive patterns
    let msg = String((error as { message?: unknown }).message ?? "");
    msg = msg.replace(/password/gi, "[REDACTED]");
    msg = msg.replace(/secret/gi, "[REDACTED]");
    msg = msg.replace(/token/gi, "[REDACTED]");
    msg = msg.replace(/key/gi, "[REDACTED]");
    return msg.substring(0, 200);
  }

  return "Internal error";
}
