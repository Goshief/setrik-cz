import type { Metadata } from "next";
import Link from "next/link";
import styles from "../podminky/podminky.module.css";

export const metadata: Metadata = {
  title: "Ochrana osobních údajů a cookies",
  description: "Informace o zpracování dat, místním úložišti a nastavení volitelné analytiky služby Šetřík.",
  alternates: { canonical: "/soukromi" },
};

export default function SoukromiPage() {
  return (
    <div className={styles.page}>
      <Link href="/" className={styles.back}>← Zpět na úvod</Link>
      <h1 className={styles.title}>Ochrana osobních údajů a cookies</h1>
      <p className={styles.updated}>Pracovní verze ze dne 21. 9. 2026; před konečným vydáním je třeba potvrdit retence, smlouvy dodavatelů a výmaz účtu.</p>
      <section className={styles.section}>
        <h2 className={styles.h2}>Správce a kontakt</h2>
        <p>Správcem osobních údajů je Klára Konečná, IČO 03264181, Bohdalice-Pavlovice 65, 683 41 Bohdalice-Pavlovice. Pro dotazy a uplatnění práv pište na klarka.konecna01@gmail.com. Další dosud neověřené části tohoto pracovního textu nepředstavují úplné splnění informační povinnosti.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>Jaké údaje a proč</h2>
        <p>Při registraci a přihlášení se zpracovává e-mail, identifikátor účtu a údaje potřebné k ověření přístupu. Pokud používáte synchronizované nákupní seznamy, sledované nabídky či další uložené funkce, ukládají se jejich položky a nastavení. Pro bezpečnost a provoz mohou vznikat technické záznamy včetně času požadavku a síťových údajů. Přihlášení a vámi vyžádané funkce slouží k poskytování služby; bezpečnostní záznamy slouží k ochraně služby a prevenci zneužití.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>Technologie a dodavatelé</h2>
        <p>Aplikační provoz je podle konfigurace projektu připraven na Cloudflare Workers (doručení webu a technické záznamy) a Supabase (databáze a přihlášení). Přesný aktuální seznam skutečně aktivovaných poskytovatelů, jejich role, smlouvy a zapojené další služby musí provozovatel ověřit podle produkčních účtů. Práce s mapou a externími odkazy může vést k přenosu technických údajů dalším poskytovatelům podle skutečně načtených zdrojů.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>Cookies, místní úložiště a volitelná analytika</h2>
        <p>Technické přihlašovací cookies slouží k zachování relace. Místní úložiště může uchovávat vámi zvolené seznamy, sledované produkty a nastavení soukromí. Volitelná analytika kliknutí a návštěv v klientském měření Šetříku je před souhlasem vypnutá. Souhlas i odmítnutí mají stejnou volbu v panelu „Nastavení soukromí“, odkud lze rozhodnutí kdykoli změnit. Odmítnutí nebrání prohlížení nabídek. Bezpečnostní a provozní záznamy nejsou řízené tímto přepínačem.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>Doby uchování a předávání mimo EHP</h2>
        <p>Údaje nejsou určeny k uchovávání déle, než je potřebné pro deklarované účely. Přesné doby pro jednotlivé tabulky, zálohy, bezpečnostní logy, účty a externí služby zatím nejsou v produkční konfiguraci úplně ověřeny a musí být před finálním vydáním doplněny. Stejně tak je nutno ověřit, zda v rámci dodavatelů dochází k předávání mimo Evropský hospodářský prostor, na jakém základě a s jakými zárukami; umístění databáze v EU samo o sobě předávání jinam nevylučuje.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>Účet, výmaz a práva</h2>
        <p>O svá práva můžete požádat také e-mailem na klarka.konecna01@gmail.com. Můžete požadovat přístup, opravu, výmaz, omezení zpracování nebo vznést námitku; právo na přenositelnost se uplatní v zákonem stanovených případech. Souhlas s volitelnou analytikou můžete kdykoli odvolat. Samoobslužný výmaz účtu a souvisejících dat zatím není na webu ověřen jako funkční; dokud nebude prověřen včetně záloh a navázaných tabulek, služba nesmí tvrdit, že jedno kliknutí vymaže vše. Máte právo podat stížnost u Úřadu pro ochranu osobních údajů (uoou.gov.cz).</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>Marketing</h2>
        <p>Souhlas s volitelnou analytikou není souhlasem se zasíláním reklamních sdělení. Marketingová rozesílka a způsob evidence souhlasu nejsou tímto nastavením aktivovány; případný budoucí marketing potřebuje samostatné vyhodnocení právního základu a možnost odhlášení.</p>
      </section>
    </div>
  );
}
