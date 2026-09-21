import type { Metadata } from "next";
import Link from "next/link";
import styles from "../podminky/podminky.module.css";

export const metadata: Metadata = {
  title: "Cookies a místní úložiště",
  description: "Informace o cookies a nastavení soukromí služby Šetřík.",
};

export default function Page() {
  return (
    <div className={styles.page}>
      <Link href="/" className={styles.back}>← Zpět na úvod</Link>
      <h1 className={styles.title}>Cookies a místní úložiště</h1>
      <section className={styles.section}><h2 className={styles.h2}>Nezbytné technologie</h2><p>Technické prostředky potřebné pro přihlášení, zabezpečení a vámi vyžádané funkce mohou být používány bez volitelného analytického souhlasu. Místní úložiště může obsahovat také nastavení soukromí a seznamů.</p></section>
      <section className={styles.section}><h2 className={styles.h2}>Volitelná analytika</h2><p>Volitelné klientské měření návštěv a kliknutí je podle aktuální implementace vypnuté do udělení souhlasu. Svou volbu můžete změnit v ovládacím prvku „Nastavení soukromí“ dostupném na webu. Odmítnutí nebrání prohlížení nabídek.</p></section>
      <section className={styles.section}><h2 className={styles.h2}>Rozsah a další podrobnosti</h2><p>Přesný seznam všech aktivních technologií, poskytovatelů a retenčních lhůt je před finálním vydáním nutné ověřit vůči produkci. Další informace jsou v <a href="/soukromi">ochraně osobních údajů</a>.</p></section>
    </div>
  );
}
