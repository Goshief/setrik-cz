export const CMS_HOMEPAGE_OFFER_ORDER_KEY = "home.offer_order";
export const CMS_HOMEPAGE_OFFER_ORDER_LIMIT = 12;

export type HomepageOfferOrderDocument = {
  version: 1;
  offerIds: string[];
};

export const DEFAULT_HOMEPAGE_OFFER_ORDER: HomepageOfferOrderDocument = {
  version: 1,
  offerIds: [],
};

function normalizeOfferId(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const normalized = String(value).trim();
  if (!normalized || normalized.length > 160) return null;
  return normalized;
}

export function validateHomepageOfferOrderPayload(
  value: unknown,
):
  | { ok: true; doc: HomepageOfferOrderDocument; value: string }
  | { ok: false; fieldErrors: Record<string, string> } {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, fieldErrors: { value: "Pořadí homepage musí být JSON objekt." } };
  }

  const raw = value as { version?: unknown; offerIds?: unknown };
  if (raw.version !== 1) {
    return { ok: false, fieldErrors: { version: "Nepodporovaná verze pořadí homepage." } };
  }
  if (!Array.isArray(raw.offerIds)) {
    return { ok: false, fieldErrors: { offerIds: "Seznam nabídek musí být pole." } };
  }

  const offerIds: string[] = [];
  const seen = new Set<string>();
  for (const rawId of raw.offerIds) {
    const offerId = normalizeOfferId(rawId);
    if (!offerId) {
      return { ok: false, fieldErrors: { offerIds: "Seznam obsahuje neplatné ID nabídky." } };
    }
    if (seen.has(offerId)) {
      return { ok: false, fieldErrors: { offerIds: "Každá nabídka smí být v pořadí jen jednou." } };
    }
    seen.add(offerId);
    offerIds.push(offerId);
  }

  if (offerIds.length > CMS_HOMEPAGE_OFFER_ORDER_LIMIT) {
    return {
      ok: false,
      fieldErrors: {
        offerIds: `Na homepage lze ručně seřadit nejvýše ${CMS_HOMEPAGE_OFFER_ORDER_LIMIT} nabídek.`,
      },
    };
  }

  const doc: HomepageOfferOrderDocument = { version: 1, offerIds };
  return { ok: true, doc, value: JSON.stringify(doc) };
}

export function parseHomepageOfferOrder(value: unknown): HomepageOfferOrderDocument {
  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      return DEFAULT_HOMEPAGE_OFFER_ORDER;
    }
  }
  const result = validateHomepageOfferOrderPayload(parsed);
  return result.ok ? result.doc : DEFAULT_HOMEPAGE_OFFER_ORDER;
}

/** Pins configured offers first, in the exact editorial order, and keeps all others stable. */
export function applyHomepageOfferOrder<T>(
  items: readonly T[],
  offerIds: readonly string[],
  getOfferId: (item: T) => string,
): T[] {
  if (offerIds.length === 0) return [...items];
  const positions = new Map(offerIds.map((id, index) => [String(id), index]));
  return items
    .map((item, index) => ({ item, index, position: positions.get(getOfferId(item)) }))
    .sort((a, b) => {
      const aPinned = a.position != null;
      const bPinned = b.position != null;
      if (aPinned && bPinned) return a.position! - b.position!;
      if (aPinned) return -1;
      if (bPinned) return 1;
      return a.index - b.index;
    })
    .map(({ item }) => item);
}
