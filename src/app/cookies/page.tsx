import type { Metadata } from "next";
import Link from "next/link";
import styles from "../podminky/podminky.module.css";

export const metadata: Metadata = {
  title: "Zásady používání cookies",
  description: "Informace o technických cookies, místním úložišti a volitelné analytice na Šetříku.",
  alternates: { canonical: "/cookies" },
};

export default function CookiesPage() {
  return (
    <div className={styles.page}>
      <Link href="/" className={styles.back}>← Zpět na úvod</Link>
      <h1 className={styles.title}>Zásady používání cookies</h1>
      <p className={styles.updated}>Účinnost od 21. 9. 2026 · Šetřík, https://setrik.cz</p>
      <section className={styles.section}>
        <h2 className={styles.h2}>1. Provozovatel</h2>
        <p>Provozovatelkou webu Šetřík je Klára Konečná, IČO 03264181, Bohdalice 65, 683 41 Bohdalice-Pavlovice, Česká republika. Písemné dotazy a žádosti můžete doručit na tuto adresu.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>2. Co jsou cookies a místní úložiště</h2>
        <p>Cookies jsou informace ukládané prohlížečem při návštěvě webu. Obdobné funkce má místní úložiště (localStorage). Některé údaje jsou nutné pro přihlášení, bezpečnost, nákupní seznam a uchování nastavení; jiné mohou být používány pro volitelnou analytiku po udělení souhlasu.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>3. Nezbytné technologie</h2>
        <p>Nezbytné cookies zajišťují přihlášení, relaci a bezpečný provoz. Místní úložiště může uchovávat nákupní seznam, sledované položky a volbu soukromí. Identifikátor návštěvy používaný v relaci má maximální dobu platnosti cookie 30 dní; místně uložená data mohou zůstat až do jejich odstranění prohlížečem. Nezbytné uložení nevyžaduje souhlas za podmínek stanovených právními předpisy.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>4. Volitelná analytika a marketing</h2>
        <p>Volitelná klientská analytika návštěv a kliknutí zůstává vypnutá, dokud ji výslovně nepovolíte. Její odmítnutí nemá bránit základnímu prohlížení webu. Marketingové sledování nyní v nastavení soukromí nenabízíme ani nezapínáme. Samostatné použití technických provozních a bezpečnostních záznamů se řídí pravidly pro ochranu osobních údajů.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>5. Volba a změna souhlasu</h2>
        <p>Volitelnou analytiku můžete přijmout nebo odmítnout v panelu „Nastavení soukromí“, který je na webu stále dostupný. Souhlas můžete kdykoli odvolat. Pouhé pokračování v prohlížení ani zavření panelu se nepovažuje za souhlas.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>6. Technologie třetích stran a správa prohlížeče</h2>
        <p>Pro přihlášení a databázi využíváme Supabase, pro provoz webu Cloudflare a při použití map Mapy.com. Podrobnosti o zpracování údajů, příjemcích a vašich právech jsou uvedeny v <Link href="/soukromi">zásadách ochrany osobních údajů</Link>. Cookies a místní úložiště můžete také odstranit v nastavení prohlížeče; omezení nezbytných technologií může narušit funkce webu.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>7. Změny zásad</h2>
        <p>Tyto zásady můžeme přiměřeně aktualizovat, pokud se změní používané technologie, účely zpracování nebo právní předpisy. Aktuální znění zveřejňujeme zde.</p>
      </section>
    </div>
  );
}
