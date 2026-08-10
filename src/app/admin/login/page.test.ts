import { describe, expect, it, vi } from "vitest";

const { redirectMock } = vi.hoisted(() => ({
  redirectMock: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
}));

import AdminLoginPage from "./page";

describe("AdminLoginPage", () => {
  it("forwards safe next destination to the shared login page", async () => {
    await expect(
      AdminLoginPage({
        searchParams: Promise.resolve({ next: "/admin/qa?tab=errors" }),
      }),
    ).rejects.toThrow(
      "REDIRECT:/prihlaseni?next=%2Fadmin%2Fqa%3Ftab%3Derrors",
    );
  });

  it("falls back to /hledani for unsafe next destinations", async () => {
    await expect(
      AdminLoginPage({
        searchParams: Promise.resolve({ next: "https://evil.example" }),
      }),
    ).rejects.toThrow("REDIRECT:/prihlaseni?next=%2Fhledani");
  });
});
