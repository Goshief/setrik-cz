/** Položka nákupního seznamu vždy reprezentuje konkrétní nabídku. */
import type { OfferRow } from "@/lib/offerDisplay";
import { stableOfferIdString } from "@/lib/offerId";
import { displayNameFromOffer } from "@/domain/offers/normalizeName";
import {
  normalizeOfferMatchPolicy,
  type OfferMatchMode,
  type OfferMatchPolicy,
} from "@/lib/offerMatchPolicy";

export type ShoppingEntryType = "product" | "manual";

export type ShoppingListEntry = {
  /** Stabilní klíč pro deduplikaci a React key */
  listKey: string;
  type: ShoppingEntryType;
  /** Text v UI */
  label: string;
  /** ID konkrétního řádku z `offers_visible`; ruční položka ho nikdy nemá. */
  offerId?: string;
  /** Lokální počet kusů; není součástí identity ani DB synchronizace. */
  quantity: number;
  /** Metadata konkrétní nabídky pro stabilní klíč a zobrazení. */
  storeId?: string;
  storeName?: string;
  /** Krátký text pro párování nabídek (název / normalizovaný název) */
  nameHint?: string;
  /** Volitelná uživatelská kategorie ruční položky. */
  category?: string;
  price?: number;
  detailPath?: string;
  /** Uživatelská pravidla pro bezpečné párování a substituce této položky. */
  matchMode?: OfferMatchMode;
  allowDifferentBrand?: boolean;
  allowDifferentPackage?: boolean;
};

export function shoppingListEntryMatchPolicy(
  entry: Pick<
    ShoppingListEntry,
    "matchMode" | "allowDifferentBrand" | "allowDifferentPackage"
  >,
): OfferMatchPolicy {
  return normalizeOfferMatchPolicy({
    mode: entry.matchMode,
    allowDifferentBrand: entry.allowDifferentBrand,
    allowDifferentPackage: entry.allowDifferentPackage,
  });
}

export function parseShoppingQuantityInput(value: unknown): number | null {
  const text = typeof value === "string" ? value.trim() : value;
  if (text === "") return null;
  const parsed = typeof text === "number" ? text : Number(text);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : null;
}

export function normalizeShoppingQuantity(value: unknown): number {
  return parseShoppingQuantityInput(value) ?? 1;
}

export function normalizeManualItemName(value: unknown): string {
  return String(value ?? "")
    .normalize("NFC")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("cs-CZ");
}

export function cleanManualItemLabel(value: unknown): string | null {
  const label = String(value ?? "").normalize("NFC").trim().replace(/\s+/g, " ");
  return label ? label : null;
}

export function makeListKey(
  e: Omit<ShoppingListEntry, "listKey" | "quantity">,
): string {
  if (e.type === "manual") {
    const normalized = normalizeManualItemName(e.label);
    return normalized ? `m:${normalized}` : "";
  }
  const offerId = stableOfferIdString(e.offerId);
  if (!offerId) return "";
  const sid = e.storeId ? String(e.storeId).trim().toLowerCase() : "";
  const hint = e.nameHint ? e.nameHint.trim().toLowerCase().slice(0, 80) : "";
  if (sid !== "" && hint !== "") {
    return `p:${offerId}:${sid}:${hint}`;
  }
  return `p:${offerId}`;
}

export function shoppingEntriesHaveSameIdentity(
  a: Pick<ShoppingListEntry, "type" | "offerId" | "label">,
  b: Pick<ShoppingListEntry, "type" | "offerId" | "label">,
): boolean {
  if (a.type !== b.type) return false;
  if (a.type === "product") {
    const aId = stableOfferIdString(a.offerId);
    const bId = stableOfferIdString(b.offerId);
    return aId != null && aId === bId;
  }
  const aName = normalizeManualItemName(a.label);
  return aName !== "" && aName === normalizeManualItemName(b.label);
}

/** Jediný sdílený výpočet identity konkrétní nabídky v nákupním seznamu. */
export function shoppingListKeyForOffer(offer: OfferRow): string {
  const offerId = stableOfferIdString(offer.id);
  if (!offerId) return "";
  const storeId =
    offer.store_id != null && String(offer.store_id).trim() !== ""
      ? String(offer.store_id)
      : undefined;
  const displayName = displayNameFromOffer(offer);
  const nameHint =
    displayName !== "Bez názvu"
      ? displayName
      : offer.extracted_name?.trim() ||
        offer.normalized_name?.trim() ||
        undefined;
  return makeListKey({
    type: "product",
    label: "",
    offerId,
    storeId,
    nameHint: nameHint?.slice(0, 120),
  });
}
