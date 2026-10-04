const EDITOR_SECTIONS = new Set([
  "homepage", "domu", "products", "produkty", "taxonomy", "kategorie", "ciselniky",
]);

export function adminSectionNeedsEditor(value: string | string[] | undefined): boolean {
  const section = Array.isArray(value) ? value[0] : value;
  return EDITOR_SECTIONS.has(section?.trim().toLowerCase() ?? "");
}
