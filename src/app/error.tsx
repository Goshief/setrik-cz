"use client";

import Link from "next/link";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main role="alert" style={{ width: "min(100% - 32px, 640px)", margin: "64px auto", display: "grid", gap: 12 }}>
      <h1 style={{ margin: 0 }}>Tuto stránku se nepodařilo načíst</h1>
      <p style={{ margin: 0 }}>
        Server při vykreslení narazil na chybu. Ostatní části webu tím nejsou vypnuté.
      </p>
      {error.digest ? <p style={{ margin: 0, color: "#52605a" }}>Kód {error.digest}</p> : null}
      <p style={{ margin: 0, display: "flex", gap: 12 }}>
        <button type="button" onClick={() => reset()}>Znovu načíst</button>
        <Link href="/">Zpět na hlavní stránku</Link>
      </p>
    </main>
  );
}
