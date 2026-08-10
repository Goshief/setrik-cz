import type { OfferRow } from "@/lib/offerDisplay";
import { offerDetailPath, buildOfferSlug } from "@/lib/offerSlug";
import { resolveOfferPrice } from "@/domain/offers/priceModel";
import { stableOfferIdString } from "@/lib/offerId";
import {
  cleanManualItemLabel,
  makeListKey,
  normalizeShoppingQuantity,
  type ShoppingListEntry,
} from "@/lib/shoppingListTypes";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";

type SharedEntry = {
  type: "product" | "manual";
  label: string;
  quantity: number;
  offerId?: string;
  storeId?: string;
  category?: string;
};

function base64UrlEncode(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64UrlDecode(value: string): string {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
  return new TextDecoder().decode(
    Uint8Array.from(binary, (char) => char.charCodeAt(0)),
  );
}

export function encodeSharedShoppingList(entries: ShoppingListEntry[]): string {
  const safe: SharedEntry[] = entries.map((entry) => ({
    type: entry.type,
    label: entry.label,
    quantity: entry.quantity,
    ...(entry.type === "product" && entry.offerId
      ? { offerId: entry.offerId, storeId: entry.storeId }
      : {}),
    ...(entry.category ? { category: entry.category } : {}),
  }));
  return base64UrlEncode(JSON.stringify({ v: 1, entries: safe }));
}

export function decodeSharedShoppingList(
  payload: string | null | undefined,
): ShoppingListEntry[] {
  if (!payload || payload.length > 12_000) return [];
  try {
    const parsed = JSON.parse(base64UrlDecode(payload)) as {
      v?: unknown;
      entries?: unknown;
    };
    if (parsed.v !== 1 || !Array.isArray(parsed.entries)) return [];
    const result: ShoppingListEntry[] = [];
    for (const raw of parsed.entries.slice(0, 200)) {
      if (!raw || typeof raw !== "object") continue;
      const value = raw as Partial<SharedEntry>;
      const type = value.type === "manual" ? "manual" : "product";
      const label = cleanManualItemLabel(value.label);
      const offerId =
        type === "product" ? stableOfferIdString(value.offerId) : null;
      if (!label || (type === "product" && !offerId)) continue;
      const entry: ShoppingListEntry = {
        type,
        label,
        quantity: normalizeShoppingQuantity(value.quantity),
        ...(offerId ? { offerId } : {}),
        ...(typeof value.storeId === "string"
          ? { storeId: value.storeId.slice(0, 120) }
          : {}),
        ...(typeof value.category === "string" && value.category.trim()
          ? { category: value.category.trim().slice(0, 120) }
          : {}),
        listKey: "",
      };
      entry.listKey = makeListKey(entry);
      if (entry.listKey) result.push(entry);
    }
    return result;
  } catch {
    return [];
  }
}

function csvCell(value: unknown): string {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

export function shoppingListCsv(
  entries: ShoppingListEntry[],
  offers: OfferRow[],
  todayYmd: string,
): string {
  const header = [
    "Název",
    "Množství",
    "Kategorie",
    "Obchod",
    "Cena Kč",
    "Offer ID",
    "Detail",
  ];
  const rows = entries.map((entry) => {
    const offer =
      entry.type === "product"
        ? offers.find(
            (item) =>
              stableOfferIdString(item.id) ===
              stableOfferIdString(entry.offerId),
          )
        : undefined;
    const price = offer
      ? resolveOfferPrice(offer, "shopping", todayYmd).effectivePrice
      : null;
    return [
      entry.label,
      entry.quantity,
      entry.category ?? offer?.category ?? "",
      offer ? formatStoreDisplayName(offer.store_id) : "",
      price ?? "",
      entry.offerId ?? "",
      offer ? offerDetailPath(buildOfferSlug(offer)) : "",
    ];
  });
  return (
    "\uFEFF" +
    [header, ...rows]
      .map((row) => row.map(csvCell).join(";"))
      .join("\r\n")
  );
}
