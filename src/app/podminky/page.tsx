import type { Metadata } from "next";
import Link from "next/link";
import styles from "./podminky.module.css";

export const metadata: Metadata = {
  title: "Podmínky užívání",
  description: "Podmínky nezávislé informační a srovnávací služby Šetřík.",
  alternates: { canonical: "/podminky" },
};

export default function PodminkyPage() {
  return (
    <div className={styles.page}>
      <Link href="/" className={styles.back}>← Zpět na úvod</Link>
      <h1 className={styles.title}>Podmínky užívání služby Šetřík</h1>
      <p className={styles.updated}>Návrh ke schválení – 21. 9. 2026. Účinnost až od schváleného zveřejnění.</p>
      <section className={styles.section}>
        <h2 className={styles.h2}>Shrnutí</h2>
        <ul className={styles.summaryList}>
          <li>Šetřík je nezávislá srovnávací služba, nikoli prodejce potravin.</li>
          <li>Ceny a dostupnost jsou orientační a závisejí na podmínkách obchodníka.</li>
          <li>Uvedení řetězce neznamená partnerství ani schválení Šetříku.</li>
          <li>Úspora není garantována; práva spotřebitelů zůstávají zachována.</li>
        </ul>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>1. Provozovatel a vymezení služby</h2>
        <p>Šetřík (https://setrik.cz/) provozuje Klára Konečná, IČO 03264181, se sídlem Bohdalice-Pavlovice 65, 683 41 Bohdalice-Pavlovice. Kontaktní e-mail: klarka.konecna01@gmail.com.</p>
        <p>Šetřík je informační služba zaměřená na porovnávání potravinových a dalších letákových nabídek. Zobrazuje dostupné údaje o cenách a podmínkách akcí; neurčuje uživateli, co má koupit, a neposkytuje individuální doporučení konkrétního nákupu. Není e-shopem, neprodává, nerezervuje ani nedodává zobrazované zboží. Případný nákup uživatel uskutečňuje u příslušného obchodníka. Tyto podmínky popisují používání webu, účtu a jeho funkcí.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>2. Nezávislost na obchodních řetězcích</h2>
        <p>Šetřík je nezávislá informační a srovnávací služba. Není oficiální službou žádného z obchodních řetězců zahrnutých do porovnání, pokud není u konkrétní spolupráce výslovně uvedeno jinak.</p>
        <p>Názvy obchodníků, výrobců a výrobků jsou používány za účelem jejich identifikace a informování o porovnávaných nabídkách.</p>
        <p>Zařazení obchodníka, jeho nabídky nebo výrobku do databáze Šetříku samo o sobě neznamená souhlas obchodníka s provozem služby, obchodní partnerství, doporučení ani schválení služby ze strany obchodníka.</p>
        <p>Šetřík nejedná jménem obchodních řetězců, nestanovuje jejich ceny a nemůže ovlivnit jejich skladovou dostupnost, regionální cenovou politiku ani změny obchodních podmínek jednotlivých prodejen.</p>
        <p>Šetřík neposkytuje jménem obchodníků záruky ceny, dostupnosti nebo možnosti zakoupení výrobku. Případná obchodní spolupráce či sponzorované umístění bude označeno podle své skutečné povahy.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>3. Porovnávání nabídek a metodika</h2>
        <p>Šetřík zobrazuje a porovnává zpracované nabídky vybraných obchodníků na základě dostupných podkladů a oprávněně získaných údajů. Výsledky nejsou úplným přehledem všech obchodů a produktů na trhu.</p>
        <p>Pro porovnání mohou být rozhodné zejména cena, jednotková cena, množství, varianta a značka výrobku, obchod či region, platnost nabídky a podmínky věrnostních slev. Srovnávat lze jen věcně srovnatelné varianty za rozlišených podmínek.</p>
        <p>Označení „nejnižší zobrazená cena“ se vztahuje pouze na konkrétní soubor právě porovnávaných a srovnatelných nabídek, nikoliv na celý trh. Zobrazení pořadí, cenového rozdílu ani automatizovaného shrnutí není pokynem ke koupi, individuálním doporučením konkrétního nákupu ani zárukou dosažení úspory. Každý uživatel samostatně zvažuje, zda a kde nakoupí.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>4. Ceny, platnost, region a úspory</h2>
        <p>Při získávání, rozpoznávání, párování, přepisu a aktualizaci nabídek může dojít k chybě; některé údaje mohou být opožděné, neúplné nebo přiřazené k nesprávné variantě výrobku. Zobrazené údaje jsou orientační. Skutečná cena a dostupnost se mohou změnit podle prodejny, regionu, času, vyprodání zásob, balení nebo podmínek obchodníka. Klubová cena může vyžadovat kartu, aplikaci, kupon či jinou podmínku uvedenou obchodníkem.</p>
        <p>Vypočtená úspora je orientační rozdíl mezi určenými porovnávanými cenami podle zobrazených podmínek, nikoliv zaručená úspora vůči obvyklé ceně či veškerým cenám na trhu. Pokud nelze nabídku spolehlivě ověřit, nemá být prezentována jako aktuální.</p>
        <p>Uživatel se při nákupním rozhodování musí řídit vlastním posouzením a aktuálními informacemi příslušného obchodníka; samotný údaj ze Šetříku nepovažujte za potvrzení nabídky. Před nákupem si ověřte konečnou cenu, balení, složení, dostupnost, platnost a podmínky akce přímo u obchodníka. Uživatel může nahlásit chybnou či neaktuální nabídku podle článku 11.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>5. Registrace, účet a nákupní seznam</h2>
        <p>Část služby lze používat bez registrace; vybrané funkce mohou vyžadovat účet. Uživatel chrání přihlašovací údaje a nesmí účet používat k neoprávněnému přístupu či narušování služby.</p>
        <p>Nákupní seznam, sledované produkty, nastavení či jejich synchronizace jsou pomocné funkce, nikoli objednávka nebo rezervace. Automatické přiřazení položky k nabídce nemusí přesně odpovídat zamýšlené značce, balení či variantě. Při bezpečnostním incidentu nebo zneužití může být přístup přiměřeně omezen.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>6. Připravované Premium a Zrnka</h2>
        <p>Premium se připravuje. Dokud není výslovně označeno jako dostupná placená služba s cenou a podmínkami, nelze jeho prezentaci chápat jako nabídku placeného předplatného.</p>
        <p>Zrnka jsou v současném přípravném režimu motivační body bez peněžní hodnoty; nejsou platebním prostředkem a sama o sobě nezakládají nárok na slevu, Premium ani jinou odměnu. Připravované odměny nelze uplatnit, dokud nejsou výslovně zpřístupněny a zveřejněny jejich pravidla.</p>
        <p>Před případným spuštěním placeného Premium nebo uplatnitelných odměn Provozovatel zveřejní samostatně cenu, obsah, dobu trvání, obnovování a ukončení předplatného a pravidla získávání, uplatnění a platnosti Zrnek včetně práv spotřebitele.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>7. Esterka a automatizované odpovědi</h2>
        <p>Esterka slouží k vyhledávání a přehledům nad dostupnými daty Šetříku. Podle aktuálního způsobu poskytování může používat automatizované postupy; pokud bude využívat generativní AI, bude to sděleno přímo v jejím rozhraní.</p>
        <p>Výstupy jsou orientační přehledy, nikoli osobní nákupní doporučení. Mohou být nepřesné a nejsou zárukou ceny, dostupnosti či úspory ani zdravotním či výživovým poradenstvím. Údaje o alergenech, složení a vhodnosti produktu ověřte u výrobce nebo na obalu.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>8. Práva k obsahu a databázi</h2>
        <p>Vlastní grafika, texty, software a jiné původní prvky Šetříku mohou být chráněny právy duševního vlastnictví. Databáze může být při splnění zákonných podmínek chráněna zvláštním právem pořizovatele databáze.</p>
        <p>Názvy, značky a další chráněné prvky třetích osob zůstávají jejich příslušným vlastníkům. Produktové ilustrace mohou být generované a nemusí vyobrazovat přesný obal či výrobek; tam, kde obrázek není přesným zobrazením, má být označen jako ilustrační.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>9. Ochrana proti neoprávněnému hromadnému získávání dat</h2>
        <p>Bez oprávnění není dovoleno obcházet bezpečnostní omezení, získávat neveřejná data ani neoprávněně hromadně či systematicky přebírat chráněné části databáze za účelem jejího dalšího zpřístupnění, komerčního využití nebo vytvoření konkurenční databáze.</p>
        <p>Zákaz se vztahuje i na neoprávněné použití chráněného obsahu při trénování AI. Nevztahuje se na užití, které právní předpisy povolují a nelze je platně smluvně vyloučit. Provozovatel může uplatnit přiměřené limity požadavků, ochranu API a opatření proti zneužití.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>10. Reklama a affiliate spolupráce</h2>
        <p>Případná reklamní sdělení, sponzorovaná umístění a provizní odkazy musí být zřetelně označeny podle jejich skutečné povahy. Pokud úhrada ovlivní řazení výsledků, uživatel o tom bude informován u výsledků nebo metodiky.</p>
        <p>Placené umístění samo o sobě nedokládá nejnižší cenu. Zařazení obchodu do běžného přehledu samo o sobě neznamená partnerství ani placené zvýhodnění.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>11. Oznámení chyb a porušení práv</h2>
        <p>Nesprávnou cenu, neaktuální nabídku, chybu obrázku, bezpečnostní problém či možné porušení práv lze nahlásit na klarka.konecna01@gmail.com. Uveďte ideálně URL, popis a dostupný podklad.</p>
        <p>Provozovatel podání prověří bez zbytečného odkladu a podle zjištění přijme přiměřené opatření, například opravu, omezení dostupnosti nebo odstranění obsahu. Zákonná práva oznamovatelů a spotřebitelů nejsou dotčena.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>12. Zrušení účtu a osobní údaje</h2>
        <p>Žádost o zrušení účtu nebo uplatnění práv k osobním údajům lze zaslat na klarka.konecna01@gmail.com. Před vyřízením může být přiměřeně ověřena totožnost žadatele. Zrušením účtu může skončit přístup k synchronizovaným seznamům a dalším uloženým funkcím.</p>
        <p>Automatický úplný samoobslužný výmaz všech navázaných dat dosud není potvrzen jako funkční. Žádosti o výmaz jsou vyřizovány v zákonném rozsahu; některé záznamy mohou být uchovány, vyžaduje-li to právní předpis či jiný zákonný důvod. Podrobnosti jsou na /soukromi.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>13. Odpovědnost a dostupnost</h2>
        <p>Šetřík neposkytuje závazné nákupní doporučení. Uživatel se rozhoduje samostatně, na vlastní uvážení a podle aktuální nabídky prodejce. Provozovatel usiluje o správné fungování služby, avšak data mohou obsahovat chyby a služba nemusí být nepřetržitě dostupná. Není zaručen výsledek nákupu, konkrétní cena u obchodníka ani dosažení určité úspory. Ceny a obchodní podmínky stanovují samotní obchodníci.</p>
        <p>Provozovatel neodpovídá za samostatná rozhodnutí obchodníků o cenách, dostupnosti a prodeji. Odpovědnost Provozovatele za vlastní jednání se řídí platnými právními předpisy. Nic v těchto podmínkách nevylučuje nebo neomezuje zákonnou odpovědnost Provozovatele ani neodnímá spotřebiteli práva, která nelze platně vyloučit.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>14. Změny podmínek a závěrečná ustanovení</h2>
        <p>Aktuální znění podmínek a datum účinnosti budou dostupné na webu. O podstatných změnách, které se týkají práv registrovaných uživatelů, budou dotčení uživatelé informováni přiměřeně předem, vyžaduje-li to povaha změny a zákon. Již vzniklá zákonná práva zůstávají zachována.</p>
        <p>Vztahy se řídí českým právem při zachování kogentních práv spotřebitelů. Případné mimosoudní řešení spotřebitelského sporu lze při splnění zákonných podmínek zahájit u České obchodní inspekce (coi.gov.cz). Kontakt Provozovatele: klarka.konecna01@gmail.com.</p>
      </section>
      <p>© 2026 Šetřík. Všechna práva vyhrazena.</p>
    </div>
  );
}
