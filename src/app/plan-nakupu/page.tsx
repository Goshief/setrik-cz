import type { Metadata } from "next";
import { ShoppingListClient } from "@/app/nabidkova-karta/ShoppingListClient";
import { ShoppingPlanInline } from "@/app/muj-nakupni-seznam/ShoppingPlanInline";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    absolute: "Plán nákupu | Šetřík",
  },
  description:
    "Naplánujte nákup v jednom nebo dvou obchodech a porovnejte orientační celkové ceny položek podle dostupných nabídek ve Šetříku.",
  alternates: {
    canonical: "/plan-nakupu",
  },
};

export default function PlanNakupuPage() {
  return (
    <>
      <ShoppingListClient offers={[]} />
      <ShoppingPlanInline />
    </>
  );
}
