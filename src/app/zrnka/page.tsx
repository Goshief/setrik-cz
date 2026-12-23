import type { Metadata } from "next";
import styles from "./page.module.css";
import { BeansGameClient } from "./BeansGameClient";

export const metadata: Metadata = {
  title: "Tvoje zrnka | Šetřík",
  description: "Sledujte nasbíraná zrnka ve Šetříku, denní sérii návštěv a připravované odměny. Zrnka získáváte za návštěvy a ukládání produktů.",
};

export default function ZrnkaPage() {
  return (
    <main className={styles.page}>
      <header className={styles.heading}>
        <h1>Tvoje zrnka</h1>
        <p>Zrnka získáváš za návštěvy a ukládání produktů. Přehled ukazuje i tvoji denní sérii.</p>
      </header>
      <BeansGameClient embedded />
    </main>
  );
}
