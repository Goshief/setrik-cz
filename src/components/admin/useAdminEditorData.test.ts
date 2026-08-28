import { describe, expect, it } from "vitest";
import { emptyAdminEditorData } from "@/lib/loadAdminEditorData";

describe("emptyAdminEditorData", () => {
  it("returns a catalog-shaped payload without offers", () => {
    const empty = emptyAdminEditorData();
    expect(empty.realItems).toEqual([]);
    expect(empty.homepageItems).toEqual([]);
    expect(empty.homepagePreviewCount).toBe(0);
    expect(empty.homepageOrderUpdatedAt).toBeNull();
  });
});
