export default function OfferDetailLoading() {
  return (
    <main
      role="status"
      aria-live="polite"
      data-testid="offer-detail-loading-state"
      style={{ width: "min(100% - 32px, 720px)", margin: "48px auto" }}
    >
      <h1>Načítáme detail nabídky</h1>
      <p>Chvíli strpení, ověřujeme aktuální údaje nabídky.</p>
    </main>
  );
}
