import type { PriceHistorySnapshot } from "@/lib/offerPriceHistory";

export type PriceRecommendation = "collecting" | "buy" | "wait" | "neutral" | "stock_up";
export type PriceConfidence = "none" | "low" | "medium" | "high";
export type OfferPriceInsight = {
  recommendation: PriceRecommendation; label: string; explanation: string;
  confidence: PriceConfidence; currentPrice: number | null; minimumPrice: number | null;
  medianPrice: number | null; maximumPrice: number | null; snapshotCount: number;
  observationDays: number; historySpanDays: number; stockUpEligible: boolean; stockUpNote: string;
  setrikScore: number | null; setrikScoreLabel: string; atHistoricalMinimum: boolean;
};
const DAY_MS = 86_400_000;
const round = (n: number) => Math.round(n * 100) / 100;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted=[...values].sort((a,b)=>a-b), m=Math.floor(sorted.length/2);
  return sorted.length%2 ? sorted[m]! : (sorted[m-1]!+sorted[m]!)/2;
}
function scoreLabel(score: number | null): string {
  if (score == null) return "Čekáme na více dat";
  if (score >= 90) return "Mimořádně výhodná cena";
  if (score >= 75) return "Velmi výhodná cena";
  if (score >= 60) return "Dobrá cena";
  if (score >= 40) return "Běžná cena";
  return "Nevýhodná cena";
}
function buildSetrikScore(
  current: number | null,
  minimum: number | null,
  medianValue: number | null,
  confidence: PriceConfidence,
): number | null {
  if (current == null || minimum == null || medianValue == null || confidence === "none") return null;
  let raw: number;
  if (current <= minimum) raw = 100;
  else if (medianValue <= minimum * 1.001) raw = current <= medianValue * 1.03 ? 80 : 45;
  else if (current <= medianValue) {
    const position = (current - minimum) / (medianValue - minimum);
    raw = 100 - position * 40;
  } else {
    const overMedian = (current - medianValue) / medianValue;
    raw = 60 - overMedian * 120;
  }
  const confidenceCap = confidence === "low" ? 85 : confidence === "medium" ? 95 : 100;
  return Math.round(clamp(raw, 0, confidenceCap));
}
export function buildOfferPriceInsight(
  snapshots: PriceHistorySnapshot[], currentPrice: number | null,
  options: { stockUpEligible?: boolean } = {},
): OfferPriceInsight {
  const daily=new Map<string,number>(), unique=new Set<string>();
  for (const s of snapshots) {
    const day=s.capturedAt?.match(/^(\d{4}-\d{2}-\d{2})/)?.[1];
    if (!day || !Number.isFinite(s.trackedPrice) || s.trackedPrice<=0) continue;
    const id=`${s.offersRawId}::${s.capturedAt}::${s.trackedPrice}`;
    if (unique.has(id)) continue;
    unique.add(id);
    daily.set(day, Math.min(daily.get(day) ?? Number.POSITIVE_INFINITY, s.trackedPrice));
  }
  const observations=[...daily].sort(([a],[b])=>a.localeCompare(b));
  const prices=observations.map(([,p])=>p);
  const minimumPrice=prices.length?round(Math.min(...prices)):null;
  const maximumPrice=prices.length?round(Math.max(...prices)):null;
  const med=median(prices), medianPrice=med==null?null:round(med);
  const first=observations[0]?.[0], last=observations.at(-1)?.[0];
  const historySpanDays=first&&last?Math.round((Date.parse(`${last}T00:00:00Z`)-Date.parse(`${first}T00:00:00Z`))/DAY_MS):0;
  const current=currentPrice!=null&&Number.isFinite(currentPrice)&&currentPrice>0?round(currentPrice):null;
  const confidence: PriceConfidence=observations.length>=8&&historySpanDays>=60?"high":
    observations.length>=5&&historySpanDays>=28?"medium":
    observations.length>=3&&historySpanDays>=14?"low":"none";
  const setrikScore = buildSetrikScore(current, minimumPrice, medianPrice, confidence);
  const atHistoricalMinimum = confidence !== "none" && current != null && minimumPrice != null && current <= minimumPrice * 1.01;
  const eligible=options.stockUpEligible===true;
  const common={currentPrice:current,minimumPrice,medianPrice,maximumPrice,snapshotCount:unique.size,
    observationDays:observations.length,historySpanDays,confidence,stockUpEligible:eligible,
    stockUpNote:eligible?"Do zásoby jen pro doloženě trvanlivý produkt.":"Do zásoby nenavrhujeme bez doložené trvanlivosti produktu.",
    setrikScore,setrikScoreLabel:scoreLabel(setrikScore),atHistoricalMinimum};
  if(confidence==="none"||current==null||minimumPrice==null||medianPrice==null)
    return {...common,recommendation:"collecting",label:"Historie se teprve sbírá",
      explanation:"Pro doporučení potřebujeme nejméně tři různé dny a alespoň 14 dní historie."};
  if(eligible&&observations.length>=5&&historySpanDays>=28&&current<=minimumPrice*1.01)
    return {...common,recommendation:"stock_up",label:"Do zásoby",
      explanation:"Cena je na historickém minimu a produkt je doloženě vhodný ke skladování."};
  if(current<=minimumPrice*1.03||current<=medianPrice*0.92)
    return {...common,recommendation:"buy",label:"Kup teď",
      explanation:`Aktuální cena je blízko historického minima ${minimumPrice.toFixed(2)} Kč.`};
  if(current>=medianPrice*1.1&&minimumPrice<=medianPrice*0.95)
    return {...common,recommendation:"wait",label:"Počkej",
      explanation:`Aktuální cena je výrazně nad historickým mediánem ${medianPrice.toFixed(2)} Kč.`};
  return {...common,recommendation:"neutral",label:"Běžná cena",
    explanation:`Aktuální cena odpovídá obvyklému pásmu kolem mediánu ${medianPrice.toFixed(2)} Kč.`};
}
