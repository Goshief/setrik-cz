/**
 * Read-only photo intake queue. A name match is only an illustration suggestion,
 * never an exact product photo or approval. No writes or external image downloads.
 */
export type PhotoIntakeRow = {
  id: string;
  store: string;
  name: string | null;
  brand: string | null;
  variant: string | null;
  pack_qty: string | number | null;
  pack_unit: string | null;
  pack_unit_qty: string | number | null;
  pack_text: string | null;
  status: string;
  page_no: number;
  leaflet_id: string;
  valid_to: string;
  approved_image_key: string | null;
  has_approved_object: boolean;
  approved_offer_id?: string | null;
};

function clean(value: string | number | null): string {
  return String(value ?? "").trim().replace(/\s+/gu, " ");
}
function identity(value: string | number | null): string {
  return clean(value).normalize("NFC").toLocaleLowerCase("cs");
}

export function groupPhotoIntake(
  rows: readonly PhotoIntakeRow[],
  suggest: (name: string, brand: string | null) => string | null,
) {
  const groups = new Map<string, {
    name: string; brand: string; variant: string; pack: string;
    count: number; approved: number; needsReview: number;
    linked: number; suggested: number; unmatched: number;
    stores: Set<string>; suggestions: Set<string>; refs: Set<string>; offerIds: Set<string>;
  }>();
  const seen = new Set<string>();
  let unnamed = 0;
  let excluded = 0;
  for (const row of rows) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    if (!["approved", "unreviewed", "quarantine"].includes(row.status)) {
      excluded++; continue;
    }
    const name = clean(row.name);
    if (!name) { unnamed++; continue; }
    // Preserve brand, variant, and the complete packaging signature.
    const key = JSON.stringify([row.name, row.brand, row.variant, row.pack_qty,
      row.pack_unit, row.pack_unit_qty, row.pack_text].map(identity));
    let group = groups.get(key);
    if (!group) {
      group = { name, brand: clean(row.brand), variant: clean(row.variant),
        pack: clean(row.pack_text) || [clean(row.pack_qty), clean(row.pack_unit_qty), clean(row.pack_unit)].filter(Boolean).join(" "),
        count: 0, approved: 0, needsReview: 0, linked: 0, suggested: 0, unmatched: 0,
        stores: new Set(), suggestions: new Set(), refs: new Set(), offerIds: new Set() };
      groups.set(key, group);
    }
    group.count++;
    if (row.status === "approved") group.approved++;
    else group.needsReview++;
    group.stores.add(row.store);
    group.refs.add(`${row.store}:${row.leaflet_id}:${row.page_no}`);
    if (row.approved_image_key && row.has_approved_object) {
      group.linked++;
      continue;
    }
    if (row.approved_offer_id && row.status === "approved") group.offerIds.add(row.approved_offer_id);
    const suggestion = suggest(name, row.brand);
    if (suggestion) { group.suggested++; group.suggestions.add(suggestion); }
    else group.unmatched++;
  }
  const items = [...groups.values()].map(({ stores, suggestions, refs, offerIds, ...group }) => ({
    ...group, stores: [...stores].sort(), suggestions: [...suggestions].sort(), refs: [...refs].sort(), offerIds: [...offerIds].sort(),
  })).sort((a, b) => (b.unmatched + b.suggested) - (a.unmatched + a.suggested)
    || a.name.localeCompare(b.name, "cs") || a.brand.localeCompare(b.brand, "cs"));
  return { items, unnamed, excluded, scanned: seen.size };
}
