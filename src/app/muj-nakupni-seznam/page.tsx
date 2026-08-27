import type { Metadata } from "next";
import { ShoppingListClient } from "@/app/nabidkova-karta/ShoppingListClient";
import { fetchOffersForUserFeed } from "@/lib/fetchOffersUserFeed";
import type { OfferRow } from "@/lib/offerDisplay";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { decodeSharedShoppingList } from "@/lib/shoppingListExchange";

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
  let offers: OfferRow[] = [];

  if (isSupabaseConfigured()) {
    try {
      const { offers: loadedOffers } = await fetchOffersForUserFeed(
        undefined,
        undefined,
        undefined,
        "date_desc",
        "",
        2000,
      );
      offers = loadedOffers;
    } catch {
      offers = [];
    }
  }

  const rawShare = (await searchParams)?.share;
  const share = Array.isArray(rawShare) ? rawShare[0] : rawShare;
  return (
    <ShoppingListClient
      offers={offers}
      sharedEntries={decodeSharedShoppingList(share)}
    />
  );
}
