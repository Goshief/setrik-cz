import type { Metadata } from "next";
import Link from "next/link";
import { loadActiveLeaflets } from "@/lib/loadActiveLeaflets";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata: Metadata = {
  title: "Aktuální akční letáky | Šetřík",
  description: "Aktuální celé letáky obchodů na jednom místě.",
  alternates: { canonical: "/letaky" },
};

type Props = { searchParams: Promise<{ retailer?: string }> };

export default async function LetakyPage({ searchParams }: Props) {
  const params = await searchParams;
  const selected = (params.retailer ?? "").trim().toLowerCase();
  const result = await loadActiveLeaflets();
  const retailers = [...new Map(result.leaflets.map((leaflet) => [leaflet.retailerId, leaflet.retailerName])).entries()].sort((a,b) => a[1].localeCompare(b[1], "cs"));
  const validSelected = selected && retailers.some(([id]) => id === selected) ? selected : "";
  const visible = validSelected ? result.leaflets.filter((leaflet) => leaflet.retailerId === validSelected) : result.leaflets;

  return (
    <main style={{width:"min(1180px, calc(100% - 32px))",margin:"0 auto",padding:"28px 0 56px"}}>
      <header style={{display:"grid",gap:8,marginBottom:20}}>
        <p style={{margin:0,fontWeight:800,color:"#166534",textTransform:"uppercase",letterSpacing:".08em",fontSize:".78rem"}}>Aktuální celé letáky</p>
        <h1 style={{margin:0}}>Akční letáky</h1>
        <p style={{margin:0,color:"#64748b"}}>Vyberte obchod a otevřete celý aktuální leták přímo na Šetříku.</p>
      </header>
      {!result.unavailable && retailers.length ? (
        <nav aria-label="Filtrovat letáky podle obchodu" style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:22}}>
          <Link href="/letaky">Všechny ({result.leaflets.length})</Link>
          {retailers.map(([id,name]) => <Link key={id} href={`/letaky?retailer=${encodeURIComponent(id)}`}>{name} ({result.leaflets.filter((leaflet)=>leaflet.retailerId===id).length})</Link>)}
        </nav>
      ) : null}
      {result.unavailable ? <p>Aktuální letáky jsou dočasně nedostupné.</p> : null}
      {!result.unavailable && result.leaflets.length === 0 ? <p>Aktuálně nemáme žádný platný leták k zobrazení.</p> : null}
      <section aria-label="Aktuální letáky" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:14}}>
        {visible.map((leaflet) => (
          <Link key={leaflet.id} href={leaflet.href} style={{border:"1px solid #e2e8f0",borderRadius:16,overflow:"hidden",background:"#fff",color:"inherit",textDecoration:"none"}}>
            <div style={{aspectRatio:"4/3",display:"grid",placeItems:"center",background:"#f1f5f9",overflow:"hidden"}}>
              <strong style={{fontSize:"1.15rem"}}>{leaflet.retailerName}</strong>
            </div>
            <div style={{display:"grid",gap:5,padding:12}}>
              <strong>{leaflet.retailerName}</strong>
              <span>{leaflet.title}</span>
              <b>Platí {leaflet.validLabel}</b>
              {leaflet.pageCount ? <small>{leaflet.pageCount} stran</small> : null}
              <small>{leaflet.hasStoredDocument ? "Celý dokument na Šetříku" : "Aktuální oficiální leták"}</small>
            </div>
          </Link>
        ))}
      </section>
    </main>
  );
}
