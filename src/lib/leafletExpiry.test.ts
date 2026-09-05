import { describe, expect, it } from "vitest";
import { leafletExpiryLabel } from "./leafletExpiry";

describe("leafletExpiryLabel", () => {
  it("uses Czech urgent labels for today and tomorrow", () => {
    expect(leafletExpiryLabel("2026-09-01", "2026-09-05", "2026-09-05")).toBe("Končí dnes");
    expect(leafletExpiryLabel("2026-09-01", "2026-09-06", "2026-09-05")).toBe("Končí zítra");
  });

  it("uses correct Czech day wording", () => {
    expect(leafletExpiryLabel("2026-09-01", "2026-09-07", "2026-09-05")).toBe("Končí za 2 dny");
    expect(leafletExpiryLabel("2026-09-01", "2026-09-09", "2026-09-05")).toBe("Končí za 4 dny");
    expect(leafletExpiryLabel("2026-09-01", "2026-09-10", "2026-09-05")).toBe("Končí za 5 dní");
  });

  it("does not produce countdowns outside the active validity window", () => {
    expect(leafletExpiryLabel("2026-09-06", "2026-09-10", "2026-09-05")).toBeNull();
    expect(leafletExpiryLabel("2026-09-01", "2026-09-04", "2026-09-05")).toBeNull();
  });

  it("rejects invalid calendar inputs", () => {
    expect(leafletExpiryLabel("2026-09-01", "2026-02-30", "2026-09-05")).toBeNull();
    expect(leafletExpiryLabel("2026-09-10", "2026-09-01", "2026-09-05")).toBeNull();
    expect(leafletExpiryLabel("2026-09-01", "2026-09-10", "05.09.2026")).toBeNull();
  });
});
