import type { Metadata } from "next";
import Link from "next/link";
import styles from "../podminky/podminky.module.css";

export const metadata: Metadata = {
  title: "Kariéra",
  description: "Informace o případné spolupráci se Šetříkem.",
};

export default function Page() {
  return (
    <div className={styles.page}>
      <Link href="/" className={styles.back}>← Zpět na úvod</Link>
      <h1 className={styles.title}>Kariéra</h1>
      <section className={styles.section}><h2 className={styles.h2}>Volné pozice</h2><p>Šetřík zde aktuálně nezveřejňuje žádnou konkrétní otevřenou pracovní pozici. Pro případný dotaz ke spolupráci napište na <a href="mailto:klarka.konecna01@gmail.com">klarka.konecna01@gmail.com</a>.</p></section>
    </div>
  );
}
