import type { Metadata } from "next";
import { BeansGameClient } from "./BeansGameClient";

export const metadata: Metadata = {
  title: "Tvoje zrnka | Šetřík",
  description: "Přehled nasbíraných zrnek, denní série a připravovaných odměn.",
};

export default function ZrnkaPage() {
  return <BeansGameClient />;
}
