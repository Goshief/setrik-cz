import type { Metadata } from "next";
import { ShoppingListClient } from "@/app/nabidkova-karta/ShoppingListClient";
import { ShoppingPlanInline } from "@/app/muj-nakupni-seznam/ShoppingPlanInline";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    absolute: "Plán nákupu | Šetřík",
  },
  description:
    "Porovnejte položky v nákupním seznamu a spočítejte nejlevnější variantu nákupu pro jeden nebo dva obchody.",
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
