import { afterEach, describe, expect, it, vi } from "vitest";
import { adminNavIsVisible, loadAdminNavAccess } from "./AdminNavLink";

describe("AdminNavLink server authorization bridge", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows the entry point only for the current server-authorized user", () => {
    expect(adminNavIsVisible("admin-1", { userId: "admin-1", allowed: true })).toBe(true);
    expect(adminNavIsVisible("admin-1", { userId: "admin-2", allowed: true })).toBe(false);
    expect(adminNavIsVisible("admin-1", { userId: "admin-1", allowed: false })).toBe(false);
    expect(adminNavIsVisible(null, { userId: "admin-1", allowed: true })).toBe(false);
  });

  it("uses the protected backend check and accepts a matching admin identity", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true, user: { id: "admin-1" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(loadAdminNavAccess("admin-1")).resolves.toEqual({
      userId: "admin-1",
      allowed: true,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/check",
      expect.objectContaining({
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      }),
    );
  });

  it("fails closed for mismatched identity, denial, and backend failure", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, user: { id: "admin-2" } }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockRejectedValueOnce(new Error("backend unavailable"));
    vi.stubGlobal("fetch", fetchMock);

    for (let attempt = 0; attempt < 3; attempt += 1) {
      await expect(loadAdminNavAccess("admin-1")).resolves.toEqual({
        userId: "admin-1",
        allowed: false,
      });
    }
  });
});
