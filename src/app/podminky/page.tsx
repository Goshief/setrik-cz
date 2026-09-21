import type { Metadata } from "next";
import Link from "next/link";
import styles from "./podminky.module.css";

export const metadata: Metadata = {
  title: "Podmínky užívání",
  description:
    "Informace o užívání Šetříku a povaze cenových přehledů; identifikaci provozovatele je nutné doplnit.",
  alternates: { canonical: "/podminky" },
};

export default function PodminkyPage() {
  return (
    <div className={styles.page}>
      <Link href="/" className={styles.back}>
        ← Zpět na úvod
      </Link>
      <h1 className={styles.title}>Podmínky užívání služby Šetřík</h1>
      <p className={styles.updated}>Pracovní text ze dne 21. 9. 2026. Přesná identifikace a kontaktní údaje provozovatele vyžadují ověření a doplnění před finálním vydáním podmínek.</p>

      <section className={styles.section}>
        <h2 className={styles.h2}>Shrnutí</h2>
        <ul className={styles.summaryList}>
          <li>Šetřík není prodejce ani obchodník — neprodává zboží.</li>
          <li>Data v aplikaci nejsou garantovaná vůči aktuální nabídce v prodejně.</li>
          <li>Provozovatel nenese odpovědnost za rozhodnutí učiněná na základě zobrazených údajů.</li>
          <li>Texty a vyhodnocení nejsou závazné doporučení k nákupu; jde o orientační přehledy z letákových dat.</li>
        </ul>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>1. Provozovatel a předmět služby</h2>
        <p>
          Služba Šetřík (dále jen „služba“) poskytuje uživateli přístup k
          přehledům a porovnáním z veřejně dostupných letákových nabídek
          zpracovaných v databázi provozovatele. Služba není e-shop, neumožňuje
          objednávku zboží ani rezervaci u prodejců a nepředstavuje nabídku ve
          smyslu občanského zákoníku. Identifikace osoby nebo firmy provozovatele,\n          její případné IČO, adresa a funkční kontakt dosud nebyly potvrzeny;\n          označení „Šetřík“ není samo o sobě právní identitou provozovatele.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>2. Charakter údajů</h2>
        <p>
          Informace v aplikaci mají výhradně orientační charakter. Vycházejí z
          údajů získaných z letáků a souvisejících podkladů a mohou se lišit od
          aktuální nabídky, ceny, dostupnosti nebo podmínek v konkrétní prodejně
          či u e-shopu. Provozovatel nezaručuje úplnost, aktuálnost ani
          správnost údajů vůči reálnému stavu u třetích osob.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>3. Doporučení a vyhodnocení (včetně Esterky)</h2>
        <p>
          Texty označené jako doporučení, odhad výhodnosti nebo srovnání jsou
          automatizované nebo redakční shrnutí nad daty v databázi. Nejde o
          finanční, právní ani investiční poradenství, o závazné tvrzení ani o
          garanci budoucí ceny nebo možného rozdílu v datech. Rozhodnutí o nákupu činí výhradně
          uživatel a měl by si ověřit podmínky přímo u prodejce.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>4. Omezení odpovědnosti</h2>
        <p>
          Uživatel využívá službu na vlastní riziko. Provozovatel neodpovídá za
          škodu vzniklou spoléháním se na zobrazené údaje, za výpadky služby,
          nepřesnosti třetích zdrojů ani za jednání obchodníků. V maximálním
          rozsahu přípustném právními předpisy je odpovědnost provozovatele
          omezena.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>5. Účet a přístup</h2>
        <p>
          Pokud služba vyžaduje přihlášení, uživatel odpovídá za ochranu
          přístupových údajů a za aktivitu pod svým účtem. Provozovatel může
          omezit nebo ukončit přístup při porušení podmínek nebo zneužití
          služby.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>6. Změny podmínek</h2>
        <p>
          Provozovatel může tyto podmínky měnit. O podstatných změnách může
          informovat zveřejněním na webu. Pokračováním v používání služby po
          změně uživatel s upraveným zněním souhlasí.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>7. Závěrečná ustanovení</h2>
        <p>
          Pokud některé ustanovení bude neplatné, zůstává platnost ostatních
          ustanovení nedotčena. Právní vztahy se řídí právním řádem České
          republiky; příslušné soudy určuje zákon.
        </p>
      </section>
    </div>
  );
}
