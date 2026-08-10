import Link from "next/link";

export default function OfferDetailNotFound() {
  return (
    <main
      data-testid="offer-detail-not-found-state"
      style={{ width: "min(100% - 32px, 720px)", margin: "48px auto" }}
    >
      <h1>Nabídka nebyla nalezena</h1>
      <p>
        Odkaz je neplatný nebo nabídku nelze bezpečně zobrazit jako veřejnou.
      </p>
      <Link href="/">Zpět na hlavní stránku</Link>
    </main>
  );
}
