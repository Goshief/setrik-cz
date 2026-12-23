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
    "Vytvořte si nákupní seznam, ukládejte produkty, sdílejte položky a porovnávejte orientační náklady na plánovaný nákup v jednom nebo dvou obchodech.",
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
      <div className="mx-auto mt-4 grid w-[min(1580px,calc(100%_-_56px))] max-w-none grid-cols-[1.2fr_.8fr] items-start gap-4 pb-8 max-[900px]:w-[calc(100%_-_20px)] max-[900px]:grid-cols-1">
        <ShoppingPlanInline />
        <ShoppingListQrShare />
      </div>
    </>
  );
}
