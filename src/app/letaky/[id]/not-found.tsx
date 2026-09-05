import Link from "next/link";

export default function LeafletNotFound() {
  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: "48px 16px" }}>
      <h1>Leták už není dostupný</h1>
      <p>Odkaz může být neplatný nebo už leták skončil. Šetřík veřejně zobrazuje pouze aktuální letáky.</p>
      <Link href="/letaky">Zobrazit aktuální letáky</Link>
    </main>
  );
}
