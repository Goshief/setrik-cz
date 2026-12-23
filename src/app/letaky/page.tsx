import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { LeafletCover } from "@/components/LeafletCover";
import { loadCatalogLeaflets } from "@/lib/loadActiveLeaflets";

// Active leaflet metadata changes far less often than page traffic. Cache the
// catalog briefly so every visitor does not trigger another Supabase RPC.
export const revalidate = 300;
export const metadata: Metadata = {
  title: "Aktuální akční letáky | Šetřík",
  description: "Prohlédněte si dostupné akční letáky obchodů na jednom místě. Vyberte obchod a zobrazte aktuální nebo připravované letákové nabídky.",
  alternates: { canonical: "/letaky" },
};

type Props = { searchParams: Promise<{ retailer?: string; period?: string }> };

const SUPPORTED_RETAILERS = [
  ["albert", "Albert"],
  ["billa", "Billa"],
  ["globus", "Globus"],
  ["kaufland", "Kaufland"],
  ["lidl", "Lidl"],
  ["penny", "Penny"],
  ["rossmann", "Rossmann"],
  ["tesco", "Tesco"],
  ["teta", "Teta"],
] as const;

export default async function LetakyPage({ searchParams }: Props) {
  const params = await searchParams;
  const selected = (params.retailer ?? "").trim().toLowerCase();
  const result = await loadCatalogLeaflets();
  const today = new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Prague",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const period = params.period === "current" || params.period === "upcoming" ? params.period : "";
  const filtered = result.leaflets.filter(l=>period==="current"?l.validFrom<=today:period==="upcoming"?l.validFrom>today:true);
  const counts = new Map<string, number>();
  for (const leaflet of filtered) counts.set(leaflet.retailerId, (counts.get(leaflet.retailerId) ?? 0) + 1);
  const validSelected = selected && SUPPORTED_RETAILERS.some(([id]) => id === selected) ? selected : "";
  const visible = validSelected ? filtered.filter((leaflet) => leaflet.retailerId === validSelected) : filtered;

  return (
    <main style={{width:"min(1180px, calc(100% - 32px))",margin:"0 auto",padding:"30px 0 64px"}}>
      <header style={{position:"relative",isolation:"isolate",overflow:"hidden",borderRadius:24,background:"#173f2d",color:"#fff",padding:"clamp(22px,4vw,42px)",marginBottom:28,minHeight:230,display:"flex",alignItems:"center"}}>
        <div style={{position:"relative",zIndex:1,width:"65%"}}>
          <p style={{display:"inline-block",margin:"0 0 16px",border:"1px solid #ffffff35",borderRadius:99,padding:"6px 12px",fontSize:12,fontWeight:800,color:"#d9f9a9"}}>● ČERSTVÉ NABÍDKY</p>
          <h1 style={{margin:0,color:"#fff",fontSize:"clamp(28px,5vw,56px)",fontWeight:900,letterSpacing:"-.04em",lineHeight:1.08}}>Nakupuj chytře.<br/><span style={{color:"#c7f36c"}}>Ušetři víc.</span></h1>
          <p style={{color:"#d4e5d9",lineHeight:1.6,maxWidth:420,marginBottom:0}}>Všechny akční letáky. Dnešní nabídky i slevy, které teprve přijdou.</p>
        </div>
        <svg aria-hidden="true" viewBox="0 0 290 240" style={{position:"absolute",right:-22,bottom:-20,width:"min(42%, 330px)",height:"auto",pointerEvents:"none"}}>
          <circle cx="200" cy="120" r="105" fill="#bcec70"/><circle cx="200" cy="120" r="124" fill="none" stroke="#bcec70" opacity=".35"/>
          <g transform="translate(105 65) rotate(-17 45 65)"><rect width="90" height="125" rx="10" fill="#fcfbeb"/><rect x="9" y="12" width="72" height="22" rx="4" fill="#f79938"/><text x="45" y="28" fill="#fff" fontSize="15" fontWeight="900" textAnchor="middle">AKCE</text><rect x="9" y="43" width="72" height="34" rx="5" fill="#ecdcc9"/><rect x="9" y="84" width="33" height="31" rx="5" fill="#e7baaa"/><rect x="47" y="84" width="33" height="31" rx="5" fill="#f8de9b"/></g>
          <g transform="translate(178 53) rotate(13 48 68)"><rect width="96" height="136" rx="10" fill="#fff"/><rect x="8" y="9" width="80" height="47" rx="6" fill="#e55737"/><text x="48" y="29" fontSize="12" fill="white" textAnchor="middle" fontWeight="700">SUPER</text><text x="48" y="48" fontSize="22" fill="#fff7b0" textAnchor="middle" fontWeight="900">CENY</text><rect x="8" y="63" width="38" height="30" rx="3" fill="#ffd88e"/><rect x="50" y="63" width="38" height="30" rx="3" fill="#c9e6a4"/></g>
          <g transform="translate(110 167) rotate(-12)"><rect width="65" height="38" rx="19" fill="#f9a64b"/><text x="32" y="27" textAnchor="middle" fontSize="23" fontWeight="900" fill="#173f2d">%</text></g>
        </svg>
      </header>

      <section aria-label="Vyber obchod" style={{marginBottom:28}}>
        <h2 style={{fontSize:"1rem",margin:"0 0 12px"}}>Vyber obchod</h2>
        <nav aria-label="Filtrovat letáky podle obchodu" style={{display:"flex",gap:10,flexWrap:"wrap"}}>
          <Link href={period?`/letaky?period=${period}`:"/letaky"} aria-current={!validSelected ? "page" : undefined} style={filterStyle(!validSelected)}>
            <span style={bubbleStyle}>Vše</span><span>Všechny obchody</span><b>{result.leaflets.length}</b>
          </Link>
          {SUPPORTED_RETAILERS.map(([id,name]) => {
            const active = validSelected === id;
            const count = counts.get(id) ?? 0;
            return (
              <Link key={id} href={`/letaky?retailer=${encodeURIComponent(id)}${period?`&period=${period}`:""}`} aria-current={active ? "page" : undefined} style={filterStyle(active)}>
                <span style={bubbleStyle}>{name.slice(0,1)}</span><span>{name}</span><b>{count}</b>
              </Link>
            );
          })}
        </nav>
      </section>

      <nav aria-label="Platnost letáků" style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:24}}>{[["","Všechny"],["current","Právě platí"],["upcoming","Již brzy"]].map(([key,label])=><Link key={key} href={`/letaky?${new URLSearchParams({...validSelected?{retailer:validSelected}:{},...key?{period:key}:{}}).toString()}`} aria-current={period===key?"page":undefined} style={{...filterStyle(period===key),background:period===key?"#173f2d":"#fff",color:period===key?"#fff":"#173f2d"}}>{label}</Link>)}</nav>
      <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",gap:16,marginBottom:14}}>
        <h2 style={{margin:0}}>Letáky podle obchodů</h2>
        <strong style={{color:"#166534"}}>{visible.length} {visible.length === 1 ? "leták" : "letáků"}</strong>
      </div>

      {result.unavailable ? <p>Aktuální letáky jsou dočasně nedostupné.</p> : null}
      {!result.unavailable && visible.length === 0 ? (
        <div style={{border:"1px solid #e2e8f0",borderRadius:18,padding:"34px 24px",background:"#fff",textAlign:"center"}}>
          <h3 style={{margin:"0 0 8px"}}>Pro tento výběr žádné letáky nemáme</h3>
          <p style={{margin:"0 0 18px",color:"#64748b"}}>Zvol jiný obchod nebo se vrať na „Všechny obchody“.</p>
          <Link href="/letaky" style={{fontWeight:800}}>Vyčistit filtr</Link>
        </div>
      ) : null}

      {SUPPORTED_RETAILERS.filter(([id])=>visible.some(l=>l.retailerId===id)).map(([id,name])=>(<section key={id} aria-label={name} style={{marginBottom:30}}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,background:"#e6f3eb",borderRadius:12,padding:"7px 14px",marginBottom:12,minHeight:44}}><h3 style={{display:"flex",alignItems:"center",gap:8,margin:0,fontSize:16,color:"#173f2d",fontWeight:800}}><span style={bubbleStyle}>{name[0]}</span>{name}<small style={{fontSize:12,color:"#526d60",fontWeight:500}}>{visible.filter(l=>l.retailerId===id).length} letáků</small></h3>{!validSelected?<Link href={`/letaky?retailer=${encodeURIComponent(id)}${period?`&period=${period}`:""}`} prefetch={false} style={{fontSize:12,fontWeight:700,color:"#173f2d",textDecoration:"none",whiteSpace:"nowrap"}}>Zobrazit vše ›</Link>:null}</div><div style={{display:"flex",gap:10,overflowX:"auto",padding:"3px 2px 10px",scrollSnapType:"x proximity"}}>{visible.filter(l=>l.retailerId===id).map((leaflet) => (
          <Link key={leaflet.id} href={leaflet.href} prefetch={false} style={{flex:"0 0 clamp(126px, 18vw, 154px)",scrollSnapAlign:"start",border:"1px solid #e2e8f0",borderRadius:14,overflow:"hidden",background:"#fff",color:"inherit",textDecoration:"none",boxShadow:"0 4px 14px rgba(15,23,42,.06)"}}>
            <div style={{aspectRatio:"3/4",display:"grid",placeItems:"center",background:"#fff",overflow:"hidden",position:"relative"}}>
              <LeafletCover id={leaflet.id} coverHref={leaflet.coverHref} retailerName={leaflet.retailerName} imageStyle={{width:"100%",height:"100%",objectFit:"contain",background:"#fff"}} />
              <span style={{position:"absolute",left:6,top:6,background:"rgba(255,255,255,.94)",border:"1px solid #e2e8f0",borderRadius:999,padding:"3px 6px",fontWeight:800,fontSize:".65rem"}}>{leaflet.retailerName}</span>
            </div>
            <div style={{display:"grid",gap:4,padding:9,fontSize:12,lineHeight:1.35}}>
              <span style={{fontSize:10,fontWeight:800,color:leaflet.validFrom>today?"#92400e":"#166534"}}>{leaflet.validFrom>today?"Již brzy":"Právě platí"}</span>
              <strong style={{fontSize:13}}>{leaflet.title}</strong>
              <span style={{color:"#64748b"}}>Platí {leaflet.validLabel}</span>
              {leaflet.pageCount ? <small>{leaflet.pageCount} stran</small> : null}
              <b style={{color:"#166534"}}>Otevřít celý leták →</b>
            </div>
          </Link>
        ))}</div></section>))}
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

