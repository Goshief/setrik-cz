import { describe, expect, it } from "vitest";
import {
  adminGuestLoginPath,
  isAdminPagePath,
  shouldBounceAdminGuest,
} from "./adminGuestRedirect";

describe("admin guest redirect", () => {
  it("identifies admin HTML routes and not admin APIs", () => {
    expect(isAdminPagePath("/admin")).toBe(true);
    expect(isAdminPagePath("/admin/login")).toBe(true);
    expect(isAdminPagePath("/admin/data/offers")).toBe(true);
    expect(isAdminPagePath("/admin/content")).toBe(true);
    expect(isAdminPagePath("/api/admin/check")).toBe(false);
    expect(isAdminPagePath("/prihlaseni")).toBe(false);
  });

  it("bounces guests from admin pages and lets session cookies through", () => {
    expect(shouldBounceAdminGuest("/admin", false)).toBe(true);
    expect(shouldBounceAdminGuest("/admin/qa", false)).toBe(true);
    expect(shouldBounceAdminGuest("/admin", true)).toBe(false);
    expect(shouldBounceAdminGuest("/prihlaseni", false)).toBe(false);
  });

  it("sends guests to the shared Next.js login with a safe next path", () => {
    expect(adminGuestLoginPath("/admin", new URLSearchParams())).toBe(
      "/prihlaseni?next=%2Fadmin",
    );
    expect(
      adminGuestLoginPath("/admin/login", new URLSearchParams("next=/admin/qa")),
    ).toBe("/prihlaseni?next=%2Fadmin%2Fqa");
    expect(adminGuestLoginPath("/admin/login", new URLSearchParams())).toBe(
      "/prihlaseni?next=%2Fadmin",
    );
    expect(
      adminGuestLoginPath(
        "/admin",
        new URLSearchParams("next=https://evil.example"),
      ),
    ).toBe("/prihlaseni?next=%2Fhledani");
  });
});
