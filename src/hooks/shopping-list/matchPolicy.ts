import { shoppingListEntryMatchPolicy, type ShoppingListEntry } from "@/lib/shoppingListTypes";

export function shoppingListMatchPolicyPayload(entry: ShoppingListEntry) {
  const policy = shoppingListEntryMatchPolicy(entry);
  return {
    match_mode: policy.mode,
    allow_different_brand: policy.allowDifferentBrand,
    allow_different_package: policy.allowDifferentPackage,
  };
}

export function sameShoppingListMatchPolicy(
  left: ShoppingListEntry,
  right: ShoppingListEntry,
): boolean {
  const a = shoppingListEntryMatchPolicy(left);
  const b = shoppingListEntryMatchPolicy(right);
  return (
    a.mode === b.mode &&
    a.allowDifferentBrand === b.allowDifferentBrand &&
    a.allowDifferentPackage === b.allowDifferentPackage
  );
}
