import { describe, expect, it } from "vitest";
import { adminSectionNeedsEditor } from "./adminEditorSection";

describe("admin editor loading", () => {
  it.each([undefined, "prehled", "dashboard", "letaky", "obsah", "obchody"])("does not load the catalog for %s", (section) => {
    expect(adminSectionNeedsEditor(section)).toBe(false);
  });
  it.each(["homepage", "domu", "products", "produkty", "taxonomy", "kategorie", "ciselniky"])("loads the catalog for %s", (section) => {
    expect(adminSectionNeedsEditor(section)).toBe(true);
  });
});
