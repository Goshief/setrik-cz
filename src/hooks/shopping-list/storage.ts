import { getShoppingListFromStorage } from "@/lib/shoppingListStorage";
import { makeListKey, normalizeShoppingQuantity, type ShoppingListEntry } from "@/lib/shoppingListTypes";
import { normalizeOfferMatchPolicy, type OfferMatchPolicy } from "@/lib/offerMatchPolicy";
import { shoppingListMatchPolicyPayload } from "./matchPolicy";

export function shoppingListInsertPayload(
  userId: string,
  entry: ShoppingListEntry,
) {
  return {
    user_id: userId,
    list_key: entry.listKey,
    entry_type: "product",
    label: entry.label,
    offer_id:
      entry.type === "manual"
        ? `manual:${entry.listKey.slice(2)}`
        : entry.offerId,
    quantity: entry.quantity,
    store_id: entry.type === "product" ? (entry.storeId ?? null) : null,
    name_hint:
      entry.type === "manual"
        ? (entry.category ?? null)
        : (entry.nameHint ?? null),
    ...shoppingListMatchPolicyPayload(entry),
  };
}

export function getEntriesFromStorage(): ShoppingListEntry[] {
  return getShoppingListFromStorage();
}

export function rowToEntry(r: {
  list_key: string;
  entry_type: string;
  label: string;
  offer_id: string | null;
  store_id: string | null;
  name_hint: string | null;
  quantity: number | null;
  match_mode?: unknown;
  allow_different_brand?: unknown;
  allow_different_package?: unknown;
}): ShoppingListEntry | null {
  if (r.entry_type !== "product" || !r.offer_id?.trim()) return null;
  const manual = r.offer_id.startsWith("manual:") || r.list_key.startsWith("m:");
  const policy = normalizeOfferMatchPolicy({
    mode:
      typeof r.match_mode === "string"
        ? (r.match_mode as OfferMatchPolicy["mode"])
        : undefined,
    allowDifferentBrand: r.allow_different_brand === true,
    allowDifferentPackage: r.allow_different_package === true,
  });
  const entry: ShoppingListEntry = {
    listKey: r.list_key,
    type: manual ? "manual" : "product",
    label: r.label,
    quantity: normalizeShoppingQuantity(r.quantity),
    matchMode: policy.mode,
    allowDifferentBrand: policy.allowDifferentBrand,
    allowDifferentPackage: policy.allowDifferentPackage,
    ...(manual
      ? { category: r.name_hint ?? undefined }
      : {
          offerId: r.offer_id,
          storeId: r.store_id ?? undefined,
          nameHint: r.name_hint ?? undefined,
        }),
  };
  const key = makeListKey(entry);
  return key ? { ...entry, listKey: key } : null;
}
