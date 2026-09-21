import { describe, expect, it, vi } from "vitest";

describe("GET /api/shopping-list/offers incident containment", () => {
  it("refuses all bulk catalog reads without loading the database", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    try {
      const { GET } = await import("./route");
      const response = await GET();
      const body = await response.json();

      expect(response.status).toBe(410);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(body.offers).toEqual([]);
      expect(body.unavailable).toBe(true);
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
