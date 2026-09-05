"use client";

export default function LetakyError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: "48px 16px" }}>
      <h1>Letáky teď nelze načíst</h1>
      <p>Aktuální katalog je dočasně nedostupný. Produktové akce Šetříku tím nejsou ovlivněné.</p>
      <button type="button" onClick={reset}>Zkusit znovu</button>
    </main>
  );
}
