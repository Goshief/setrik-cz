import type { Metadata } from "next";
import Link from "next/link";
import { LocationPreferences } from "@/components/LocationPreferences";

export const metadata: Metadata = {
  title: "Nastavit polohu | Šetřík",
  description: "Nastav maximální vzdálenost a počet obchodů pro budoucí optimalizaci nákupu.",
  alternates: { canonical: "/poloha" },
};

export default function PolohaPage() {
  return (
    <main style={{ maxWidth: 1180, margin: "0 auto", padding: "32px 16px 64px" }}>
      <p><Link href="/akce">← Zpět na nabídky</Link></p>
      <LocationPreferences />
    </main>
  );
}
