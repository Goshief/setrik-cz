import type { Metadata } from "next";
import Link from "next/link";
import styles from "../podminky/podminky.module.css";

export const metadata: Metadata = {
  title: "O Šetříku",
  description: "Informace o nezávislé srovnávací službě Šetřík.",
};

export default function Page() {
  return (
    <div className={styles.page}>
      <Link href="/" className={styles.back}>← Zpět na úvod</Link>
      <h1 className={styles.title}>O Šetříku</h1>
      <section className={styles.section}><h2 className={styles.h2}>Co Šetřík dělá</h2><p>Šetřík je nezávislá informační služba. Přehledně porovnává dostupné potravinové a další letákové nabídky; sám zboží neprodává, nerezervuje ani nedodává.</p></section>
      <section className={styles.section}><h2 className={styles.h2}>Jak přistupovat k cenám</h2><p>Údaje mohou být neúplné, opožděné nebo chybné. Před nákupem se řiďte aktuální cenou, dostupností a podmínkami příslušného obchodníka. Šetřík nenahrazuje vlastní rozhodnutí uživatele.</p></section>
      <section className={styles.section}><h2 className={styles.h2}>Provozovatel</h2><p>Klára Konečná, IČO 03264181, Bohdalice-Pavlovice 65, 683 41 Bohdalice-Pavlovice. Kontakt: <a href="mailto:klarka.konecna01@gmail.com">klarka.konecna01@gmail.com</a>. Podrobnosti najdete v <a href="/podminky">podmínkách užívání</a>. </p></section>
    </div>
  );
}
