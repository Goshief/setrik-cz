import type { Metadata } from "next";
import Link from "next/link";
import { loadActiveLeaflets } from "@/lib/loadActiveLeaflets";
import styles from "./LeafletsCatalog.module.css";

// Only public, currently valid documents are returned by the existing loader.
// Keep cache bounded so expired leaflets do not linger for long.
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
  for (const leaflet of result.leaflets) {
    counts.set(leaflet.retailerId, (counts.get(leaflet.retailerId) ?? 0) + 1);
  }
  const validSelected = SUPPORTED_RETAILERS.some(([id]) => id === selected) ? selected : "";
  const visible = validSelected
    ? result.leaflets.filter((leaflet) => leaflet.retailerId === validSelected)
    : result.leaflets;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>Letáky tento týden</p>
        <h1>Akční letáky</h1>
        <p>Prohlédni si titulní strany a otevři celý leták přímo na Šetříku.</p>
      </header>

      <nav aria-label="Filtrovat letáky podle obchodu" className={styles.filters}>
        <Link href="/letaky" aria-current={!validSelected ? "page" : undefined}
          className={styles.filter}>Všechny obchody <span>{result.leaflets.length}</span></Link>
        {SUPPORTED_RETAILERS.map(([id, name]) => (
          <Link key={id} href={`/letaky?retailer=${encodeURIComponent(id)}`}
            aria-current={validSelected === id ? "page" : undefined} className={styles.filter}>
            {name} <span>{counts.get(id) ?? 0}</span>
          </Link>
        ))}
      </nav>

      <section aria-labelledby="leaflets-title" className={styles.section}>
        <div className={styles.sectionHeading}>
          <h2 id="leaflets-title">{validSelected
            ? SUPPORTED_RETAILERS.find(([id]) => id === validSelected)?.[1]
            : "Všechny aktuální letáky"}</h2>
          <span>{visible.length} {visible.length === 1 ? "leták" : "letáků"}</span>
        </div>
        {result.unavailable ? (
          <p role="status" className={styles.notice}>Aktuální letáky jsou dočasně nedostupné.</p>
        ) : visible.length === 0 ? (
          <div className={styles.empty}>
            <strong>Pro tento výběr nemáme platný leták.</strong>
            <p>Zkus jiný obchod nebo se vrať na všechny letáky.</p>
            <Link href="/letaky">Všechny obchody →</Link>
          </div>
        ) : (
          <div className={styles.rail}>
            {visible.map((leaflet) => (
              <Link key={leaflet.id} href={leaflet.href} className={styles.card}
                aria-label={`${leaflet.title}, platí ${leaflet.validLabel}`}>
                <span className={styles.cover}>
                  {leaflet.coverHref ? (
                    // Covers are bounded and edge cached by /api/letaky/[id]/cover.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={leaflet.coverHref} alt={`Titulní strana letáku ${leaflet.title}`}
                      loading="lazy" decoding="async" />
                  ) : <span className={styles.placeholder}>{leaflet.retailerName}</span>}
                </span>
                <span className={styles.details}>
                  <strong title={leaflet.title}>{leaflet.title}</strong>
                  <span>{leaflet.validLabel}</span>
                  <small>{leaflet.pageCount ? `${leaflet.pageCount} stran · ` : ""}Otevřít leták →</small>
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
