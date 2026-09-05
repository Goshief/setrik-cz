import type { Metadata } from "next";
import { ShoppingListClient } from "@/app/nabidkova-karta/ShoppingListClient";
import { decodeSharedShoppingList } from "@/lib/shoppingListExchange";
import { ShoppingListQrShare } from "./ShoppingListQrShare";
import { ShoppingPlanInline } from "./ShoppingPlanInline";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    absolute: "Můj nákupní seznam | Šetřík",
  },
  description:
    "Spravujte nákupní seznam, sdílejte ho a přímo na jednom místě spočítejte nejlevnější variantu nákupu pro jeden nebo dva obchody.",
  alternates: {
    canonical: "/muj-nakupni-seznam",
  },
};

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function MujNakupniSeznamPage({ searchParams }: PageProps) {
  const rawShare = (await searchParams)?.share;
  const share = Array.isArray(rawShare) ? rawShare[0] : rawShare;
  return (
    <>
      <ShoppingListClient
        offers={[]}
        sharedEntries={decodeSharedShoppingList(share)}
      />
      <ShoppingPlanInline />
      <ShoppingListQrShare />
    </>
  );
}
