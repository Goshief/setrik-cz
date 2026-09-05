"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function LeafletRegionButton({ retailerId, currentLeafletId }: { retailerId: string; currentLeafletId: string }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "loading" | "same" | "missing" | "error">("idle");

  async function locate() {
    if (!navigator.geolocation) { setState("error"); return; }
    setState("loading");
    navigator.geolocation.getCurrentPosition(async (position) => {
      try {
        const branchesResponse = await fetch(`/api/location/branches?lat=${encodeURIComponent(position.coords.latitude)}&lon=${encodeURIComponent(position.coords.longitude)}&radius=25`, { cache: "no-store" });
        const payload = await branchesResponse.json() as { branches?: Array<{ id: string | number; retailer_id?: string; distanceKm?: number }> };
        const nearest = (payload.branches ?? [])
          .filter((branch) => String(branch.retailer_id ?? "").toLowerCase() === retailerId.toLowerCase())
          .sort((a, b) => Number(a.distanceKm ?? Infinity) - Number(b.distanceKm ?? Infinity))[0];
        if (!nearest) { setState("missing"); return; }
        const response = await fetch(`/api/letaky/region?retailer=${encodeURIComponent(retailerId)}&region=${encodeURIComponent(String(nearest.id))}`, { cache: "no-store" });
        const region = await response.json() as { leaflet?: { id?: string; href?: string; regional?: boolean } | null };
        if (!region.leaflet?.href) { setState("missing"); return; }
        if (region.leaflet.id === currentLeafletId) { setState("same"); return; }
        router.push(region.leaflet.href);
      } catch { setState("error"); }
    }, () => setState("error"), { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 });
  }

  return (
    <div data-leaflet-region-control="true">
      <button type="button" onClick={() => void locate()} disabled={state === "loading"}>
        {state === "loading" ? "Hledám nejbližší prodejnu…" : "Najít leták pro mou prodejnu"}
      </button>
      {state === "same" ? <span role="status">Zobrazený leták odpovídá nejbližší dostupné variantě.</span> : null}
      {state === "missing" ? <span role="status">Pro nejbližší prodejnu nemáme zvláštní aktuální variantu.</span> : null}
      {state === "error" ? <span role="status">Polohu se nepodařilo použít. Leták můžete dál prohlížet.</span> : null}
    </div>
  );
}
