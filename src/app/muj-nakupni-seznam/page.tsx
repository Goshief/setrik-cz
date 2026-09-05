import type { Metadata } from "next";
import { ShoppingListClient } from "@/app/nabidkova-karta/ShoppingListClient";
import { decodeSharedShoppingList } from "@/lib/shoppingListExchange";
import { ShoppingListQrShare } from "./ShoppingListQrShare";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    absolute: "Můj nákupní seznam | Šetřík",
  },
  description:
    "Spravujte svůj nákupní seznam, množství jednotlivých položek a přehled nákupu na jednom místě.",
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
      <ShoppingListQrShare />
    </>
  );
}
