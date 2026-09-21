import type { Metadata } from "next";
import Link from "next/link";
import styles from "../podminky/podminky.module.css";

export const metadata: Metadata = {
  title: "Nahlásit problém",
  description: "Jak Šetříku nahlásit chybu v nabídce nebo porušení práv.",
};

export default function Page() {
  return (
    <div className={styles.page}>
      <Link href="/" className={styles.back}>← Zpět na úvod</Link>
      <h1 className={styles.title}>Nahlásit problém</h1>
      <section className={styles.section}><h2 className={styles.h2}>Co lze nahlásit</h2><p>Nesprávnou cenu, balení, prodejnu, platnost, nedostupnou nabídku, problém s obrázkem, bezpečnostní incident nebo podezření na porušení práv.</p></section>
      <section className={styles.section}><h2 className={styles.h2}>Jak postupovat</h2><p>Pošlete e-mail na <a href="mailto:klarka.konecna01@gmail.com">klarka.konecna01@gmail.com</a>; uveďte odkaz na stránku, popis chyby a případné podklady. Neposílejte hesla ani tajné přístupové klíče.</p></section>
      <section className={styles.section}><h2 className={styles.h2}>Vyřízení</h2><p>Podnět prověříme a podle výsledku přijmeme přiměřené opatření, například opravu či omezení dostupnosti obsahu. Uplatnění zákonných práv není podáním podnětu dotčeno.</p></section>
    </div>
  );
}
