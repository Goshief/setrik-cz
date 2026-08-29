import type { Metadata } from "next";
import Link from "next/link";
import { LocationPreferencesBootstrap } from "@/components/LocationPreferencesBootstrap";

export const metadata: Metadata = {
  title: "Nastavit polohu | Šetřík",
  description: "Nastav maximální vzdálenost a počet obchodů pro budoucí optimalizaci nákupu.",
  alternates: { canonical: "/poloha" },
};

export default function PolohaPage() {
  return (
    <main style={{ maxWidth: 1480, margin: "0 auto", padding: "24px 20px 56px", position: "relative" }}>
      <Link
        href="/akce"
        aria-label="Zavřít nastavení polohy"
        title="Zavřít"
        style={{
          position: "absolute",
          zIndex: 1500,
          top: 34,
          right: 34,
          width: 34,
          height: 34,
          display: "grid",
          placeItems: "center",
          borderRadius: 8,
          background: "rgba(255,255,255,.92)",
          color: "#111827",
          textDecoration: "none",
          fontSize: 28,
          lineHeight: 1,
          boxShadow: "0 1px 4px rgba(15,23,42,.12)",
        }}
      >
        ×
      </Link>
      <LocationPreferencesBootstrap />
    </main>
  );
}
