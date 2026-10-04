import { describe, expect, it } from "vitest";
import {
  applyLeafletRestore,
  archiveStatusIfExpired,
  canTransitionLeaflet,
  diffLeafletSnapshots,
  isLeafletPubliclyVisible,
  type LeafletSnapshot,
} from "@/lib/leafletPublication";

const base: LeafletSnapshot = {
  title: "Lidl 40. týden",
  summary: "",
  locationLabel: "Celá ČR",
  retailerId: "lidl",
  validFrom: "2026-10-01",
  validTo: "2026-10-06",
  publicationStatus: "draft",
  storagePath: "admin/lidl/a.pdf",
  sourceUrl: null,
  coverPath: null,
  pagePaths: [],
  linkedOfferIds: [],
};

describe("leaflet publication", () => {
  it("hides a draft even when the dates are current", () => {
    expect(isLeafletPubliclyVisible({
      publicationStatus: "draft",
      validFrom: "2026-10-01",
      validTo: "2026-10-06",
      today: "2026-10-04",
    })).toBe(false);
    expect(isLeafletPubliclyVisible({
      publicationStatus: "active",
      validFrom: "2026-10-01",
      validTo: "2026-10-06",
      today: "2026-10-04",
    })).toBe(true);
    expect(isLeafletPubliclyVisible({
      publicationStatus: null,
      validFrom: "2026-10-01",
      validTo: "2026-10-06",
      today: "2026-10-04",
    })).toBe(true);
  });

  it("allows review then publish, and archives an expired active leaflet", () => {
    expect(canTransitionLeaflet("draft", "active")).toBe(false);
    expect(canTransitionLeaflet("draft", "review")).toBe(true);
    expect(canTransitionLeaflet("review", "active")).toBe(true);
    expect(canTransitionLeaflet("active", "archived")).toBe(true);
    expect(archiveStatusIfExpired("active", "2026-10-03", "2026-10-04")).toBe("archived");
    expect(archiveStatusIfExpired("draft", "2026-10-03", "2026-10-04")).toBe("draft");
  });

  it("records a description change separately from a replaced source file", () => {
    const next: LeafletSnapshot = {
      ...base,
      summary: "Sleva na mléko",
      storagePath: "admin/lidl/a-v2.pdf",
    };
    const groups = diffLeafletSnapshots(base, next).map((change) => change.group);
    expect(groups).toEqual(["editorial", "source_file"]);
  });

  it("restores the previous description and refuses to mix it with the source file", () => {
    const restored = applyLeafletRestore(base, "editorial", { summary: "Starý popis", title: "Lidl 39. týden" });
    expect(restored.ok).toBe(true);
    if (restored.ok) {
      expect(restored.snapshot.summary).toBe("Starý popis");
      expect(restored.snapshot.storagePath).toBe(base.storagePath);
    }
    expect(applyLeafletRestore(base, "source_file", { storagePath: "old.pdf" }).ok).toBe(false);
  });
});
