import type { Metadata } from "next";
import Link from "next/link";
import { PUBLIC_RETAIL_CATEGORIES } from "@/domain/offers/publicRetailTaxonomy";

export const metadata: Metadata = {
  title: "Kategorie slev a akcí | Šetřík",
  description: "Procházej aktuální nabídky podle stabilních kategorií Šetříku.",
  alternates: { canonical: "/slevy" },
};

export default function SlevyPage() {
  return (
    <main style={{ maxWidth: 1180, margin: "0 auto", padding: "32px 16px 64px" }}>
      <header style={{ marginBottom: 28 }}>
        <p style={{ margin: 0, opacity: 0.65 }}>Kategorie</p>
        <h1 style={{ margin: "6px 0 10px" }}>Najdi nabídky podle toho, co opravdu kupuješ</h1>
        <p style={{ maxWidth: 720 }}>
          Kategorie jsou nezávislé na názvech z jednotlivých letáků, takže stejné zboží najdeš na jednom místě napříč obchody.
        </p>
      </header>

      <section
        aria-label="Kategorie nabídek"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 14,
        }}
      >
        {PUBLIC_RETAIL_CATEGORIES.map((category) => (
          <Link
            href={`/slevy/${category.id}`}
            key={category.id}
            style={{
              display: "block",
              padding: 18,
              border: "1px solid rgba(0,0,0,.12)",
              borderRadius: 16,
              textDecoration: "none",
              color: "inherit",
              background: "white",
            }}
          >
            <strong>{category.label}</strong>
            <span style={{ display: "block", marginTop: 6, opacity: 0.65 }}>
              Zobrazit aktuální nabídky →
            </span>
          </Link>
        ))}
      </section>

      <p style={{ marginTop: 28 }}>
        <Link href="/akce">Nebo zobrazit všechny aktivní nabídky</Link>
      </p>
    </main>
  );
}
