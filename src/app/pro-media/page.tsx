import type { Metadata } from "next";
import Link from "next/link";
import styles from "../podminky/podminky.module.css";

export const metadata: Metadata = {
  title: "Pro média",
  description: "Kontaktní informace o službě Šetřík pro média.",
};

export default function Page() {
  return (
    <div className={styles.page}>
      <Link href="/" className={styles.back}>← Zpět na úvod</Link>
      <h1 className={styles.title}>Pro média</h1>
      <section className={styles.section}><h2 className={styles.h2}>O službě</h2><p>Šetřík je nezávislá informační služba pro porovnávání potravinových a dalších letákových nabídek. Není oficiální službou zobrazených obchodních řetězců.</p></section>
      <section className={styles.section}><h2 className={styles.h2}>Mediální dotazy</h2><p>Dotazy ke službě a žádosti o vyjádření posílejte na <a href="mailto:klarka.konecna01@gmail.com">klarka.konecna01@gmail.com</a>.</p></section>
    </div>
  );
}
