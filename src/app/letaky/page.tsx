import type { Metadata } from "next";
import Link from "next/link";
import { loadActiveLeaflets } from "@/lib/loadActiveLeaflets";
import styles from "./page.module.css";

export const revalidate = 900;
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
  const retailers = [...new Map(result.leaflets.map((leaflet) => [leaflet.retailerId, leaflet.retailerName])).entries()]
    .sort((a,b) => a[1].localeCompare(b[1], "cs"));
  const validSelected = selected && retailers.some(([id]) => id === selected) ? selected : "";
  const visible = validSelected ? result.leaflets.filter((leaflet) => leaflet.retailerId === validSelected) : result.leaflets;

  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>Aktuální celé letáky</p>
        <h1>Akční letáky</h1>
        <p>Vyberte obchod a otevřete celý aktuální leták přímo na Šetříku.</p>
      </header>

      {!result.unavailable && retailers.length ? (
        <nav className={styles.filters} aria-label="Filtrovat letáky podle obchodu">
          <Link className={!validSelected ? styles.activeFilter : styles.filter} href="/letaky">Všechny ({result.leaflets.length})</Link>
          {retailers.map(([id, name]) => {
            const count = result.leaflets.filter((leaflet) => leaflet.retailerId === id).length;
            return <Link key={id} className={validSelected === id ? styles.activeFilter : styles.filter} href={`/letaky?retailer=${encodeURIComponent(id)}`}>{name} ({count})</Link>;
          })}
        </nav>
      ) : null}

      {result.unavailable ? <p className={styles.state}>Aktuální letáky jsou dočasně nedostupné.</p> : null}
      {!result.unavailable && result.leaflets.length === 0 ? <p className={styles.state}>Aktuálně nemáme žádný platný leták k zobrazení.</p> : null}

      <section className={styles.grid} aria-label="Aktuální letáky">
        {visible.map((leaflet) => (
          <Link key={leaflet.id} href={leaflet.href} className={styles.card}>
            <div className={styles.cover}>
              {leaflet.coverHref ? <img src={leaflet.coverHref} alt={`${leaflet.retailerName} – ${leaflet.title}`} loading="lazy" /> : <strong>{leaflet.retailerName}</strong>}
            </div>
            <div className={styles.body}>
              <strong>{leaflet.retailerName}</strong>
              <span>{leaflet.title}</span>
              <b>Platí {leaflet.validLabel}</b>
              {leaflet.pageCount ? <small>{leaflet.pageCount} stran</small> : null}
            </div>
          </Link>
        ))}
      </section>
    </main>
  );
}
