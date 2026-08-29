import { describe, expect, it } from "vitest";
import { adminFail, adminOk } from "@/lib/admin/apiResponse";
import { adminErrorMessage, isAdminOkPayload } from "@/lib/admin/apiError";
import { sanitizeAuditValue } from "@/lib/admin-audit-logger";

describe("admin error contract", () => {
  it("returns a nested error object without stack traces", async () => {
    const response = adminFail("UNAUTHORIZED", "Unauthorized", { correlationId: "corr-1" });
    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body).toEqual({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Unauthorized" },
      correlationId: "corr-1",
    });
    expect(JSON.stringify(body)).not.toMatch(/at Object/);
  });

  it("returns ok/data on success", async () => {
    const response = adminOk({ count: 3 }, { correlationId: "corr-2" });
    const body = await response.json();
    expect(body).toEqual({ ok: true, data: { count: 3 }, correlationId: "corr-2" });
    expect(isAdminOkPayload(body)).toBe(true);
  });

  it("reads both legacy string errors and nested contract errors", () => {
    expect(adminErrorMessage({ error: "Nope" }, "fallback")).toBe("Nope");
    expect(
      adminErrorMessage({ error: { code: "FORBIDDEN", message: "Forbidden" } }, "fallback"),
    ).toBe("Forbidden");
  });
});

describe("admin audit sanitization", () => {
  it("redacts secrets and does not keep raw tokens", () => {
    const sanitized = sanitizeAuditValue({
      password: "hunter2",
      access_token: "abc",
      nested: { service_role: "role-key", title: "Máslo" },
    }) as Record<string, unknown>;
    expect(sanitized.password).toBe("[REDACTED]");
    expect(sanitized.access_token).toBe("[REDACTED]");
    expect((sanitized.nested as Record<string, unknown>).service_role).toBe("[REDACTED]");
    expect((sanitized.nested as Record<string, unknown>).title).toBe("Máslo");
  });
});
