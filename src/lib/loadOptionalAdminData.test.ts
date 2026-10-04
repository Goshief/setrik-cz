import { describe, expect, it, vi } from "vitest";
import { loadOptionalAdminData } from "./loadOptionalAdminData";

describe("loadOptionalAdminData", () => {
  it("preserves loaded data, including a successfully empty catalog", async () => {
    const data = { realItems: [] };
    expect(await loadOptionalAdminData(async () => data)).toBe(data);
  });

  it.each([
    { code: "42501", message: "permission denied" },
    new Error("database timeout"),
  ])("marks a failed editor read unavailable without rejecting the admin page", async (error) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await loadOptionalAdminData(async () => { throw error; })).toBeNull();
      expect(log).toHaveBeenCalledWith("[admin] editor data unavailable");
    } finally {
      log.mockRestore();
    }
  });
});
