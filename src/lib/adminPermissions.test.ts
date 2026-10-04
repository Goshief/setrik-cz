import { describe, expect, it } from "vitest";
import { decideAdminAccess, isMissingRoleColumn, roleAllows } from "@/lib/adminPermissions";

describe("admin permissions", () => {
  it("lets the owner publish a leaflet and blocks content editors", () => {
    expect(roleAllows("owner", "leaflets.publish")).toBe(true);
    expect(roleAllows("offers", "leaflets.publish")).toBe(true);
    expect(roleAllows("content", "leaflets.publish")).toBe(false);
    expect(roleAllows("content", "content.write")).toBe(true);
    expect(roleAllows("partner", "offers.write")).toBe(false);
  });

  it("treats a blank stored role as owner and rejects an unknown role", () => {
    expect(decideAdminAccess({ capability: "leaflets.write", storedRole: null, roleColumnAvailable: true })).toEqual({
      allowed: true,
      role: "owner",
    });
    expect(decideAdminAccess({ capability: "leaflets.write", storedRole: "externista", roleColumnAvailable: true }).allowed).toBe(false);
  });

  it("keeps current admins working until the role column exists", () => {
    expect(decideAdminAccess({
      capability: "history.restore",
      storedRole: undefined,
      roleColumnAvailable: false,
    })).toEqual({ allowed: true, role: "owner" });
    expect(isMissingRoleColumn({ code: "42703", message: "column admin_users.role does not exist" })).toBe(true);
    expect(isMissingRoleColumn({ message: "permission denied" })).toBe(false);
  });
});
