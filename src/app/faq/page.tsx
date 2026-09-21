import type { Metadata } from "next";
import Link from "next/link";
import styles from "../podminky/podminky.module.css";

export const metadata: Metadata = {
  title: "Nápověda / FAQ",
  description: "Odpovědi na časté otázky ke Šetříku.",
};

export default function Page() {
  return (
    <div className={styles.page}>
      <Link href="/" className={styles.back}>← Zpět na úvod</Link>
      <h1 className={styles.title}>Nápověda / FAQ</h1>
      <section className={styles.section}><h2 className={styles.h2}>Prodává Šetřík potraviny?</h2><p>Ne. Šetřík zobrazuje a porovnává dostupné nabídky obchodů. Nákup se uskutečňuje u obchodníka.</p></section>
      <section className={styles.section}><h2 className={styles.h2}>Je zobrazená cena závazná?</h2><p>Ne. Cena a dostupnost jsou orientační; ověřte je u konkrétní prodejny včetně platnosti akce, věrnostní karty, kuponu, regionu a balení.</p></section>
      <section className={styles.section}><h2 className={styles.h2}>Dává mi Esterka doporučení, co koupit?</h2><p>Esterka poskytuje orientační přehledy nad dostupnými daty. Může se mýlit a nenahrazuje vlastní rozhodnutí, informace na obalu ani informace obchodníka.</p></section>
      <section className={styles.section}><h2 className={styles.h2}>Kdo je partnerem Šetříku?</h2><p>Zařazení obchodního řetězce samo o sobě neznamená partnerství nebo souhlas řetězce s provozem služby.</p></section>
      <section className={styles.section}><h2 className={styles.h2}>Jak nahlásit chybu nebo požádat o zrušení účtu?</h2><p>Chybu nahlaste na <a href="/nahlasit">stránce hlášení</a>. Žádosti o zrušení účtu a práva k osobním údajům posílejte na <a href="/kontakt">kontaktní e-mail</a>.</p></section>
    </div>
  );
}
