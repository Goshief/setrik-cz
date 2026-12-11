"use client";

import { useState } from "react";
import { LeafletCover } from "@/components/LeafletCover";

type Props = { id: string; coverHref: string | null; retailerName: string; viewerHref: string };

export function LeafletReader({ id, coverHref, retailerName, viewerHref }: Props) {
  const [opened, setOpened] = useState(false);
  const embedded = viewerHref.startsWith("/api/letaky/");

  return (
    <div className="overflow-hidden rounded-2xl border border-emerald-100 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-50 p-3 text-sm font-semibold text-emerald-950">
        {embedded ? (
          <button type="button" aria-expanded={opened} aria-controls="leaflet-document" className="rounded-lg bg-emerald-800 px-4 py-2 text-white" onClick={() => setOpened(!opened)}>
            {opened ? "Zpět na první stranu" : "Listovat celým letákem"}
          </button>
        ) : <span>První strana</span>}
        <a href={viewerHref} target="_blank" rel="noreferrer" className="underline">Otevřít leták samostatně</a>
      </div>
      <div id="leaflet-document" className="bg-slate-50">
        {opened && embedded ? (
          <iframe title={`Leták ${retailerName}`} src={`${viewerHref}#page=1&view=FitH`} className="block min-h-[78vh] w-full border-0" />
        ) : (
          <LeafletCover id={id} coverHref={coverHref} retailerName={retailerName} priority imageStyle={{ width: "100%", height: "min(74vh, 780px)", objectFit: "contain" }} />
        )}
      </div>
    </div>
  );
}
