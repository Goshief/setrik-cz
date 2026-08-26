import {
  cleanManualItemLabel,
  makeListKey,
  normalizeShoppingQuantity,
  shoppingEntriesHaveSameIdentity,
  shoppingListEntryMatchPolicy,
  type ShoppingListEntry,
} from "./shoppingListTypes";

export const SHOPPING_LIST_STORAGE_KEY = "setrik_shopping_list_v1";
export const SHOPPING_LIST_COOKIE_KEY = "setrik_shopping_list_hints";

export function getShoppingListFromStorage(): ShoppingListEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SHOPPING_LIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const entries = parsed
      .filter(
        (
          x,
        ): x is Omit<ShoppingListEntry, "quantity"> & {
          quantity?: unknown;
        } =>
          x != null &&
          typeof x === "object" &&
          typeof (x as ShoppingListEntry).listKey === "string" &&
          ["product", "manual"].includes(
            String((x as ShoppingListEntry).type),
          ) &&
          typeof (x as ShoppingListEntry).label === "string",
      )
      .map((entry): ShoppingListEntry | null => {
        const type = entry.type === "manual" ? "manual" : "product";
        const label =
          type === "manual"
            ? cleanManualItemLabel(entry.label)
            : String(entry.label).trim();
        if (!label) return null;
        const candidate: ShoppingListEntry = {
          ...entry,
          type,
          label,
          quantity: normalizeShoppingQuantity(entry.quantity),
        };
        if (
          "matchMode" in entry ||
          "allowDifferentBrand" in entry ||
          "allowDifferentPackage" in entry
        ) {
          const policy = shoppingListEntryMatchPolicy(candidate);
          candidate.matchMode = policy.mode;
          candidate.allowDifferentBrand = policy.allowDifferentBrand;
          candidate.allowDifferentPackage = policy.allowDifferentPackage;
        }
        if (type === "product" && !candidate.offerId?.trim()) return null;
        const canonicalKey = makeListKey(candidate);
        if (!canonicalKey) return null;
        return { ...candidate, listKey: canonicalKey };
      })
      .filter((entry): entry is ShoppingListEntry => entry != null);
    const unique: ShoppingListEntry[] = [];
    for (const entry of entries) {
      if (!unique.some((item) => shoppingEntriesHaveSameIdentity(item, entry))) {
        unique.push(entry);
      }
    }
    return unique;
  } catch {
    return [];
  }
}

/** Lokální záznamy jsou poslední, proto pro shodný listKey zachovají quantity. */
export function mergeShoppingEntriesPreferLocal(
  remote: ShoppingListEntry[],
  local: ShoppingListEntry[],
): ShoppingListEntry[] {
  const merged: ShoppingListEntry[] = [];
  for (const entry of [...remote, ...local]) {
    const index = merged.findIndex((item) =>
      shoppingEntriesHaveSameIdentity(item, entry),
    );
    if (index >= 0) merged[index] = entry;
    else merged.push(entry);
  }
  return merged;
}

export function setShoppingListToStorage(entries: ShoppingListEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      SHOPPING_LIST_STORAGE_KEY,
      JSON.stringify(entries),
    );
  } catch {
    /* quota */
  }
}
