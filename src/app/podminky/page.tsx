import type { Metadata } from "next";
import Link from "next/link";
import styles from "./podminky.module.css";

export const metadata: Metadata = {
  title: "Podmínky užívání",
  description: "Všeobecné podmínky nezávislé služby Šetřík pro porovnání letákových nabídek a orientačních cenových rozdílů.",
  alternates: { canonical: "/podminky" },
};

export default function PodminkyPage() {
  return (
    <div className={styles.page}>
      <Link href="/" className={styles.back}>← Zpět na úvod</Link>
      <h1 className={styles.title}>Všeobecné podmínky používání služby Šetřík</h1>
      <p className={styles.updated}>Účinnost od 21. 9. 2026 · https://setrik.cz</p>
      <section className={styles.section}>
        <h2 className={styles.h2}>1. Identifikace provozovatelky</h2>
        <p>Provozovatelkou webu https://setrik.cz (dále „Šetřík“ nebo „služba“) je Klára Konečná, IČO 03264181, sídlo Bohdalice 65, 683 41 Bohdalice-Pavlovice, Česká republika. Písemné dotazy a podněty lze doručit na uvedenou adresu. Tyto podmínky se vztahují na přístup k webu a jeho bezplatným informačním funkcím.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>2. Charakter a účel služby</h2>
        <p>Šetřík je nezávislá informační služba zaměřená na přehled a porovnávání veřejně dostupných letákových nabídek, vyhledávání produktů a orientační cenové rozdíly. Může poskytovat nákupní seznamy, nákupní plány a automatizovaná shrnutí (včetně Esterky). Šetřík není e-shopem, prodejcem prezentovaného zboží ani oficiální službou obchodních řetězců. Vložení zboží do seznamu nepředstavuje objednávku ani rezervaci.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>3. Zdroje a zpracování nabídek</h2>
        <p>Informace vycházejí z dostupných letákových nabídek a dalších podkladů obchodníků. Zpracování a přiřazování produktů může být automatizované nebo poloautomatizované. Mohou vzniknout chyby při rozpoznání výrobku, značky, hmotnosti, ceny, jednotkové ceny, podmínek akce či platnosti. Aktualizace neprobíhají zaručeně v reálném čase. Šetřík nezahrnuje nutně všechny nabídky, prodejny ani obchodníky.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>4. Ceny, akce a dostupnost</h2>
        <p>Všechny uvedené ceny, slevy a dostupnosti jsou orientační. Skutečné údaje se mohou lišit podle prodejny a regionu, doby nákupu, zásob, varianty a gramáže výrobku, věrnostní karty, aplikace, minimálního odběru nebo dalších podmínek. <strong>Před nákupem si vždy ověřte cenu, dostupnost, dobu platnosti a úplné podmínky přímo u příslušného obchodníka.</strong> Šetřík nemůže obchodníka zavázat k prodeji za cenu uvedenou na webu.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>5. Cenová porovnání a úspory</h2>
        <p>Porovnání se týká pouze vybraných nabídek dostupných v databázi a případně zvoleného období či lokality. Cenový rozdíl je orientační výpočet mezi dostupnými hodnotami, nikoli záruka nejnižší ceny nebo skutečně dosažitelné úspory. Výsledek nemusí zahrnovat veškeré náklady nákupu, dostupnost zboží v jedné prodejně ani všechny konkurenční nabídky. Při porovnání odlišných výrobků nebo balení má výsledek omezenou vypovídací hodnotu. Nákupní rozhodnutí činí uživatel samostatně.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>6. Nezávislost na obchodních řetězcích</h2>
        <p>Uvedení názvu obchodníka, výrobce, produktu nebo ochranné známky slouží k identifikaci nabídky. Pokud není výslovně uvedeno jinak, neznamená partnerství, zastoupení ani schválení služby daným obchodníkem. Ochranné známky, loga, fotografie a další chráněný obsah třetích osob náleží jejich oprávněným vlastníkům. Šetřík neusiluje o znevažování obchodníků nebo výrobků; výsledky jsou informativním srovnáním dostupných údajů.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>7. Omezení záruk a odpovědnosti</h2>
        <p>Služba je poskytována v aktuálně dostupné podobě. Provozovatelka negarantuje nepřerušený provoz, úplnost dat, bezchybnost automatizovaného zpracování ani přesnost cen v konkrétní prodejně. V maximálním rozsahu přípustném právními předpisy neodpovídá za následky samostatných nákupních rozhodnutí učiněných podle orientačních údajů, rozdíly mezi zobrazenou a skutečnou cenou nebo související cesty a náklady, nevzniká-li zákonná povinnost k náhradě. Za prodej zboží, jeho vlastnosti a plnění vůči zákazníkovi odpovídá příslušný obchodník v rozsahu stanoveném zákonem.</p>
        <p><strong>Žádné ustanovení těchto podmínek nevylučuje ani neomezuje odpovědnost nebo zákonná práva, která podle závazných právních předpisů nelze předem vyloučit či omezit.</strong></p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>8. Nákupní seznam, účet a doporučení</h2>
        <p>Nákupní seznam je pomůcka pro plánování, nikoli objednávka, rezervace ani potvrzení dostupnosti produktů. Součty a odhady jsou orientační. Uživatel si chrání vlastní přihlašovací údaje. Automatizovaná shrnutí a doporučení mohou být neúplná nebo chybná a nejsou závazným doporučením konkrétního nákupu.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>9. Práva k obsahu a podněty obchodníků</h2>
        <p>Vlastní grafika, texty a software Šetříku mohou být chráněny právními předpisy. Bez příslušného oprávnění není dovoleno neoprávněně hromadně přebírat chráněné části webu; zákonná práva uživatelů a třetích osob zůstávají zachována. Pokud jste obchodník nebo držitel práv a domníváte se, že zveřejněná nabídka nebo obsah je nepřesný či zasahuje do vašich práv, zašlete identifikaci obsahu, odkaz a důvod podnětu na adresu provozovatelky uvedenou v bodu 1. Oprávněné podněty prověříme a v odůvodněných případech obsah opravíme nebo odstraníme.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>10. Změny služby a podmínek</h2>
        <p>Provozovatelka může v zákonném rozsahu aktualizovat obsah a funkce, opravovat či odstraňovat nabídky a z technických či bezpečnostních důvodů provoz přerušit. Aktuální podmínky zveřejňuje na této stránce. Placené funkce, pokud budou skutečně nabízeny, vyžadují samostatné informace a podmínky konkrétního prodeje nebo předplatného.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>11. Osobní údaje a cookies</h2>
        <p>Podrobnosti jsou uvedeny v <Link href="/soukromi">Zásadách ochrany osobních údajů</Link> a <Link href="/cookies">Zásadách používání cookies</Link>. Souhlas s volitelnou analytikou se neuděluje pouhým prohlížením webu.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>12. Závěrečná ustanovení</h2>
        <p>Právní vztahy se řídí českým právem, aniž jsou dotčena kogentní ustanovení chránící spotřebitele. Neplatnost některého ustanovení sama o sobě nemá vliv na ostatní ustanovení. Tyto podmínky nabývají účinnosti dne 21. září 2026.</p>
      </section>
    </div>
  );
}
