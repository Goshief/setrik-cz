"use client";

import { useMemo } from "react";
import { OfferShoppingActions } from "./OfferShoppingActions";
import { productCardDataToOfferRow } from "@/lib/productCardToOfferRow";
import type { ProductCardData } from "@/components/prehled/types";

type Props = {
  product: ProductCardData;
};

/** Jedno tlačítko: přidá tuto nabídku do Nabídkové karty (stejná logika jako v tabulce). */
export function ProductShoppingBar({ product }: Props) {
  const offer = useMemo(() => productCardDataToOfferRow(product), [product]);
  return <OfferShoppingActions offer={offer} layout="card" />;
}
