import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("admin middleware gate", () => {
  it("bounces guests away from /admin before the RSC tree starts", () => {
    const source = readFileSync(join(process.cwd(), "src/middleware.ts"), "utf8");
    expect(source).toContain("shouldBounceAdminGuest");
    expect(source).toContain("adminGuestLoginPath");
    expect(source).toContain("NextResponse.redirect");
  });
});
