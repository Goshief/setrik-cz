"use client";

import Link from "next/link";

export default function OfferDetailError({ reset }: { reset: () => void }) {
  return (
    <main
      role="alert"
      data-testid="offer-detail-error-state"
      style={{ width: "min(100% - 32px, 720px)", margin: "48px auto" }}
    >
      <h1>Detail nabídky se nepodařilo načíst</h1>
      <p>
        Databáze momentálně nevrátila spolehlivý výsledek. Zkuste stránku načíst
        znovu později.
      </p>
      <button type="button" onClick={() => reset()}>
        Zkusit znovu
      </button>{" "}
      <Link href="/">Zpět na hlavní stránku</Link>
    </main>
  );
}
