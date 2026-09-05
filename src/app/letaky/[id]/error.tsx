"use client";

import Link from "next/link";

export default function LeafletDetailError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: "48px 16px" }}>
      <h1>Leták teď nelze otevřít</h1>
      <p>Dokument nebo jeho prohlížeč je dočasně nedostupný.</p>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <button type="button" onClick={reset}>Zkusit znovu</button>
        <Link href="/letaky">Zpět na letáky</Link>
      </div>
    </main>
  );
}
