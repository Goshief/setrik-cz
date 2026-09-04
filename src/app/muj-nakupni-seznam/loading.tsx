export default function MujNakupniSeznamLoading() {
  return (
    <main
      role="status"
      aria-live="polite"
      aria-busy="true"
      style={{ maxWidth: 1200, margin: "0 auto", padding: "28px 20px 56px" }}
    >
      <h1>Můj nákupní seznam</h1>
      <p>Načítám položky a bezpečná pravidla alternativ.</p>
    </main>
  );
}
