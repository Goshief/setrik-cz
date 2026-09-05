import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default function PlanNakupuPage() {
  redirect("/muj-nakupni-seznam#plan-nakupu");
}
