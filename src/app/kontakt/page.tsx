import type { Metadata } from "next";
import Link from "next/link";
import styles from "../podminky/podminky.module.css";

export const metadata: Metadata = {
  title: "Kontakt",
  description: "Kontaktní údaje provozovatele Šetříku.",
};

export default function Page() {
  return (
    <div className={styles.page}>
      <Link href="/" className={styles.back}>← Zpět na úvod</Link>
      <h1 className={styles.title}>Kontakt</h1>
      <section className={styles.section}><h2 className={styles.h2}>Provozovatel</h2><p>Klára Konečná, IČO 03264181, Bohdalice-Pavlovice 65, 683 41 Bohdalice-Pavlovice.</p></section>
      <section className={styles.section}><h2 className={styles.h2}>E-mail</h2><p>Pro dotazy ke službě, podmínkám, soukromí, obsahu i bezpečnosti pište na <a href="mailto:klarka.konecna01@gmail.com">klarka.konecna01@gmail.com</a>.</p></section>
      <section className={styles.section}><h2 className={styles.h2}>Chybná nabídka nebo porušení práv</h2><p>Konkrétní nabídku či technickou závadu můžete oznámit přes stránku <a href="/nahlasit">Nahlásit problém</a>. Žádost o práva k osobním údajům lze rovněž zaslat e-mailem.</p></section>
    </div>
  );
}
