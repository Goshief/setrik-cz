import type { Metadata } from "next";
import Link from "next/link";
import styles from "./podminky.module.css";

export const metadata: Metadata = {
  title: "Podmínky užívání",
  description: "Podmínky nezávislého informačního porovnávání nabídek Šetřík.",
  alternates: { canonical: "/podminky" },
};

export default function PodminkyPage() {
  return (
    <div className={styles.page}>
      <Link href="/" className={styles.back}>← Zpět na úvod</Link>
      <h1 className={styles.title}>Podmínky užívání služby Šetřík</h1>
      <p className={styles.updated}>Znění ze dne 21. 9. 2026; účinné od zveřejnění.</p>
      <section className={styles.section}>
        <h2 className={styles.h2}>1. Provozovatel a charakter služby</h2>
        <p>Provozovatel: Klára Konečná, IČO 03264181, Bohdalice-Pavlovice 65, 683 41 Bohdalice-Pavlovice, Česká republika. Šetřík je nezávislá informační služba pro zobrazení a porovnání dostupných nabídek obchodníků. Není prodejcem zobrazeného zboží, neuzavírá kupní smlouvy jménem obchodníků a nezajišťuje dodání ani rezervaci výrobků. Uvedení obchodníka neznamená jeho partnerství se Šetříkem ani schválení služby.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>2. Zdroj a povaha údajů</h2>
        <p>Údaje vycházejí ze zpracovaných letáků a dalších dostupných podkladů. Ceny, balení, platnost, podmínky věrnostní karty, složení a dostupnost se mohou lišit podle prodejny, regionu nebo času. Informace jsou orientační a nemusí zahrnovat všechny obchodníky či nabídky. Ceny a podmínky si před nákupem ověřte přímo u obchodníka. Šetřík neručí za obsah nabídky třetí osoby ani nezaručuje skladovou dostupnost.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>3. Cenové porovnání a Esterka</h2>
        <p>Porovnání se vztahuje pouze k nabídkám zpracovaným službou. „Nejnižší zobrazená cena“ neznamená nejnižší cenu na celém trhu. Jednotková cena je přepočtem z uvedené ceny a množství; vypočtený rozdíl není cenou obchodníka ani zárukou úspory. Esterka vyhledává a shrnuje dostupná data, nemusí však odpovědět správně nebo úplně. Její výstupy nejsou závazným doporučením k nákupu ani individuálním zdravotním či dietním poradenstvím.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>4. Účet, nákupní seznam a Zrnka</h2>
        <p>Uživatel chrání své přístupové údaje a nesmí účet zneužívat. Šetřík může při porušení podmínek omezit přístup v přiměřeném rozsahu. Nákupní seznam slouží k osobnímu přehledu, nikoli k objednávce. Zrnka jsou virtuální body bez samostatné peněžní hodnoty; aktuálně je nelze směnit za peníze, slevu ani jiné odměny. Pravidla případných budoucích odměn budou zveřejněna před jejich spuštěním. Funkce Premium mohou být připravovány; tento dokument sám o sobě nezakládá placené předplatné.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>5. Reklama a externí odkazy</h2>
        <p>Pokud jsou nabídky placeně propagovány, musí být odpovídajícím způsobem označeny. Affiliate odkaz může provozovateli přinést provizi. Externí odkazy vedou na stránky dalších subjektů, jejichž obsah ani obchodní podmínky Šetřík neurčuje.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>6. Obsah a databáze</h2>
        <p>Vlastní texty, grafika, software a databáze Šetříku mohou být chráněny autorským a zvláštním databázovým právem. Bez příslušného oprávnění není dovoleno hromadně či systematicky přebírat chráněný obsah, obcházet technické limity, zpřístupňovat interní API ani vytvářet jeho neoprávněné kopie; zákonná oprávnění uživatelů zůstávají zachována. Názvy a označení obchodníků náležejí příslušným vlastníkům.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>7. Opravy a odpovědnost</h2>
        <p>V případě zjištěné chyby nebo námitky k právům třetích osob může provozovatel údaj prověřit, opravit či dočasně skrýt. Služba může být při údržbě nebo výpadku nedostupná. Provozovatel neodpovídá za samostatná jednání obchodníků. Tím nejsou dotčena práva spotřebitelů ani odpovědnost, kterou nelze podle práva předem vyloučit nebo omezit.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>8. Soukromí, změny a závěrečná ustanovení</h2>
        <p>Informace o nakládání s osobními údaji najdete v <Link href="/soukromi">Zásadách ochrany osobních údajů</Link>. O podstatných změnách podmínek bude provozovatel informovat vhodným způsobem před jejich účinností, pokud to okolnosti vyžadují. Právní vztahy se řídí českým právem; zákonná práva spotřebitelů tím nejsou dotčena.</p>
      </section>
    </div>
  );
}
