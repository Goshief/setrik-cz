import type { Metadata } from "next";
import Link from "next/link";
import styles from "../podminky/podminky.module.css";

export const metadata: Metadata = {
  title: "Mapa stránek",
  description: "Přehled základních stránek služby Šetřík.",
};

export default function Page() {
  return (
    <div className={styles.page}>
      <Link href="/" className={styles.back}>← Zpět na úvod</Link>
      <h1 className={styles.title}>Mapa stránek</h1>
      <section className={styles.section}><h2 className={styles.h2}>Služba</h2><p><a href="/">Domů</a> · <a href="/akce">Akce</a> · <a href="/letaky">Letáky</a> · <a href="/muj-nakupni-seznam">Nákupní seznam</a></p></section>
      <section className={styles.section}><h2 className={styles.h2}>Společnost a podpora</h2><p><a href="/o-nas">O nás</a> · <a href="/kontakt">Kontakt</a> · <a href="/faq">Nápověda</a> · <a href="/nahlasit">Nahlásit problém</a></p></section>
      <section className={styles.section}><h2 className={styles.h2}>Právní</h2><p><a href="/podminky">Podmínky užívání</a> · <a href="/soukromi">Ochrana osobních údajů</a> · <a href="/cookies">Cookies</a></p></section>
    </div>
  );
}
