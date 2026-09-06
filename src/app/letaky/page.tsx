import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { loadActiveLeaflets } from "@/lib/loadActiveLeaflets";

// Active leaflet metadata changes far less often than page traffic. Cache the
// catalog briefly so every visitor does not trigger another Supabase RPC.
export const revalidate = 300;
export const metadata: Metadata = {
  title: "Aktuální akční letáky | Šetřík",
  description: "Aktuální celé letáky obchodů na jednom místě.",
  alternates: { canonical: "/letaky" },
};

type Props = { searchParams: Promise<{ retailer?: string }> };

const SUPPORTED_RETAILERS = [
  ["albert", "Albert"],
  ["billa", "Billa"],
  ["dm", "Dm Drogerie"],
  ["globus", "Globus"],
  ["kaufland", "Kaufland"],
  ["kosik", "Košík"],
  ["lidl", "Lidl"],
  ["penny", "Penny"],
  ["rohlik", "Rohlík"],
  ["rossmann", "Rossmann"],
  ["tesco", "Tesco"],
  ["teta", "Teta"],
] as const;

export default async function LetakyPage({ searchParams }: Props) {
  const params = await searchParams;
  const selected = (params.retailer ?? "").trim().toLowerCase();
  const result = await loadActiveLeaflets();
  const counts = new Map<string, number>();
  for (const leaflet of result.leaflets) counts.set(leaflet.retailerId, (counts.get(leaflet.retailerId) ?? 0) + 1);
  const validSelected = selected && SUPPORTED_RETAILERS.some(([id]) => id === selected) ? selected : "";
  const visible = validSelected ? result.leaflets.filter((leaflet) => leaflet.retailerId === validSelected) : result.leaflets;

  return (
    <main style={{width:"min(1180px, calc(100% - 32px))",margin:"0 auto",padding:"30px 0 64px"}}>
      <header style={{display:"grid",gap:10,marginBottom:28,maxWidth:760}}>
        <p style={{margin:0,fontWeight:900,color:"#166534",textTransform:"uppercase",letterSpacing:".09em",fontSize:".78rem"}}>Letáky tento týden</p>
        <h1 style={{margin:0,fontSize:"clamp(2rem,5vw,3.6rem)",lineHeight:1}}>Co je tento týden v akci?</h1>
        <p style={{margin:0,color:"#64748b",fontSize:"1.05rem",lineHeight:1.55}}>Projdi si aktuální celé letáky obchodů, otevři konkrétní leták a listuj jím přímo na Šetříku.</p>
      </header>

      <section aria-label="Vyber obchod" style={{marginBottom:28}}>
        <h2 style={{fontSize:"1rem",margin:"0 0 12px"}}>Vyber obchod</h2>
        <nav aria-label="Filtrovat letáky podle obchodu" style={{display:"flex",gap:10,flexWrap:"wrap"}}>
          <Link href="/letaky" aria-current={!validSelected ? "page" : undefined} style={filterStyle(!validSelected)}>
            <span style={bubbleStyle}>Vše</span><span>Všechny obchody</span><b>{result.leaflets.length}</b>
          </Link>
          {SUPPORTED_RETAILERS.map(([id,name]) => {
            const active = validSelected === id;
            const count = counts.get(id) ?? 0;
            return (
              <Link key={id} href={`/letaky?retailer=${encodeURIComponent(id)}`} aria-current={active ? "page" : undefined} style={filterStyle(active)}>
                <span style={bubbleStyle}>{name.slice(0,1)}</span><span>{name}</span><b>{count}</b>
              </Link>
            );
          })}
        </nav>
      </section>

      <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",gap:16,marginBottom:14}}>
        <h2 style={{margin:0}}>Všechny aktivní letáky</h2>
        <strong style={{color:"#166534"}}>{visible.length} {visible.length === 1 ? "aktivní leták" : "aktivních letáků"}</strong>
      </div>

      {result.unavailable ? <p>Aktuální letáky jsou dočasně nedostupné.</p> : null}
      {!result.unavailable && visible.length === 0 ? (
        <div style={{border:"1px solid #e2e8f0",borderRadius:18,padding:"34px 24px",background:"#fff",textAlign:"center"}}>
          <h3 style={{margin:"0 0 8px"}}>Pro tento výběr žádné letáky nemáme</h3>
          <p style={{margin:"0 0 18px",color:"#64748b"}}>Zvol jiný obchod nebo se vrať na „Všechny obchody“.</p>
          <Link href="/letaky" style={{fontWeight:800}}>Vyčistit filtr</Link>
        </div>
      ) : null}

      <section aria-label="Aktuální letáky" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",gap:18}}>
        {visible.map((leaflet) => (
          <Link key={leaflet.id} href={leaflet.href} style={{border:"1px solid #e2e8f0",borderRadius:18,overflow:"hidden",background:"#fff",color:"inherit",textDecoration:"none",boxShadow:"0 8px 26px rgba(15,23,42,.06)"}}>
            <div style={{aspectRatio:"3/4",display:"grid",placeItems:"center",background:"#fff",overflow:"hidden",position:"relative"}}>
              {leaflet.coverHref ? (
                <img
                  src={leaflet.coverHref}
                  alt={`${leaflet.retailerName} – první strana letáku`}
                  loading="lazy"
                  decoding="async"
                  style={{width:"100%",height:"100%",objectFit:"contain",background:"#fff"}}
                />
              ) : null}
              <span style={{position:"absolute",left:10,top:10,background:"rgba(255,255,255,.94)",border:"1px solid #e2e8f0",borderRadius:999,padding:"6px 9px",fontWeight:900,fontSize:".78rem"}}>{leaflet.retailerName}</span>
            </div>
            <div style={{display:"grid",gap:6,padding:14}}>
              <strong style={{fontSize:"1.02rem"}}>{leaflet.title}</strong>
              <span style={{color:"#64748b"}}>Platí {leaflet.validLabel}</span>
              {leaflet.pageCount ? <small>{leaflet.pageCount} stran</small> : null}
              <b style={{color:"#166534"}}>Otevřít celý leták →</b>
            </div>
          </Link>
        ))}
      </section>
    </main>
  );
}

function filterStyle(active: boolean): CSSProperties {
  return {
    display:"inline-flex",alignItems:"center",gap:8,padding:"8px 11px 8px 8px",borderRadius:999,
    border: active ? "2px solid #166534" : "1px solid #dbe4ee",background: active ? "#f0fdf4" : "#fff",
    color:"inherit",textDecoration:"none",fontWeight:800,
  };
}

const bubbleStyle: CSSProperties = {
  width:32,height:32,borderRadius:"50%",display:"grid",placeItems:"center",background:"#ecfdf5",color:"#166534",fontWeight:900,fontSize:".78rem",
};
