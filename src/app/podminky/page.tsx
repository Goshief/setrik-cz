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
      <p className={styles.updated}>Návrh ke schválení. Datum účinnosti bude doplněno při zveřejnění finálního znění.</p>
      <section className={styles.section}>
        <h2 className={styles.h2}>1. Provozovatel služby</h2>
        <p>Provozovatelkou internetové služby Šetřík, dostupné na https://setrik.cz/, je Klára Konečná, IČO 03264181, se sídlem Bohdalice-Pavlovice 65, 683 41 Bohdalice-Pavlovice. Kontaktní e-mail: klarka.konecna01@gmail.com. Dále jen „Provozovatelka“.</p>
        <p>Tyto podmínky upravují pravidla využívání internetové služby Šetřík, jejích veřejných stránek, uživatelských účtů a dalších funkcí.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>2. Co je Šetřík</h2>
        <p>Šetřík je nezávislá informační a srovnávací služba zaměřená především na potravinové a další letákové nabídky obchodních řetězců. Zobrazuje dostupné informace o výrobcích, cenách, obchodních řetězcích, době platnosti akcí a dalších podmínkách nabídek.</p>
        <p>Šetřík není internetovým obchodem ani prodejcem zobrazovaného zboží; nepřijímá objednávky potravin, nerezervuje ani nedodává zboží, nestanovuje ceny obchodů, nezaručuje dostupnost výrobků, neposkytuje závazná ani individuální nákupní doporučení a negarantuje dosažení konkrétní finanční úspory.</p>
        <p>Pokud se uživatel rozhodne zobrazovaný výrobek zakoupit, uskutečňuje nákup u příslušného obchodníka a za podmínek tohoto obchodníka.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>3. Nezávislost na obchodních řetězcích</h2>
        <p>Šetřík není oficiální službou žádného z obchodních řetězců zahrnutých do porovnání, pokud není u konkrétní spolupráce výslovně uvedeno jinak. Názvy obchodníků, výrobců a výrobků se používají za účelem jejich identifikace a informování o porovnávaných nabídkách.</p>
        <p>Zařazení obchodníka, jeho nabídky nebo výrobku do databáze samo o sobě neznamená souhlas obchodníka s provozem služby, obchodní partnerství, doporučení ani schválení Šetříku ze strany obchodníka.</p>
        <p>Šetřík nejedná jménem řetězců a neovlivňuje jejich skladovou dostupnost, regionální cenovou politiku ani podmínky jednotlivých prodejen. Skutečná spolupráce a placené zvýraznění budou označeny podle své povahy.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>4. Zdroje údajů a způsob porovnávání</h2>
        <p>Šetřík vytváří přehledy z dostupných informací o letákových a dalších zveřejněných nabídkách zpracovávaných ve své databázi. Při porovnávání může zohledňovat označení a variantu výrobku, značku, hmotnost, objem, počet kusů, cenu, jednotkovou cenu, obchod, oblast, platnost a podmínky věrnostních slev.</p>
        <p>Služba nemusí obsahovat všechny výrobky, prodejny, obchodní řetězce ani všechny aktuálně dostupné nabídky na trhu. Označení ceny jako nejnižší nebo nabídky jako výhodnější se vztahuje pouze na konkrétní soubor srovnatelných údajů a použitých kritérií, nikoliv na celý trh.</p>
        <p>Výsledky představují orientační srovnání údajů, nikoli závazné posouzení, který výrobek má uživatel koupit.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>5. Možné chyby a neaktuální informace</h2>
        <p>Při získávání, rozpoznávání, přepisu, přiřazování, porovnávání nebo aktualizaci dat může dojít k chybě. Informace mohou být neúplné, opožděné, nesprávně přiřazené k výrobku nebo variantě či založené na nabídce, jejíž platnost skončila.</p>
        <p>Zobrazení nabídky na Šetříku samo o sobě nepotvrzuje, že výrobek bude možné za uvedenou cenu skutečně zakoupit. Rozhodující údaje musí uživatel ověřit u příslušného obchodníka.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>6. Ceny, slevy a dostupnost</h2>
        <p>Konečnou cenu, dostupnost výrobku a podmínky prodeje určuje příslušný obchodník. Cena se může lišit podle regionu, prodejny, období, skladové dostupnosti nebo podmínek konkrétní akce.</p>
        <p>Zvýhodněná cena může vyžadovat věrnostní kartu, registraci v aplikaci, kupon, určité množství nebo minimální hodnotu nákupu. Šetřík nemůže zaručit, že uživatel splňuje podmínky každé zobrazované slevy.</p>
        <p>Rozhodující je aktuální nabídka a podmínky konkrétního obchodníka.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>7. Výpočet cenového rozdílu a úspory</h2>
        <p>Zobrazený cenový rozdíl, procentuální rozdíl nebo orientační úspora jsou výsledkem výpočtu z údajů dostupných ve službě. Nemusí představovat skutečnou úsporu konkrétního uživatele.</p>
        <p>Skutečná případná úspora závisí na alternativním nákupu uživatele, ceně, množství, prodejně a podmínkách. Šetřík neslibuje ani negarantuje konkrétní částku, procento nebo jiný finanční výsledek. Údaj slouží výhradně k informativnímu porovnání.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>8. Vlastní rozhodnutí uživatele</h2>
        <p>Šetřík poskytuje informace a nástroje pro porovnání, nikoli pokyny k nákupu. Uživatel sám rozhoduje, zda a kde nakoupí, kterou značku nebo variantu zvolí, zda je pro něj nabídka výhodná a zda splňuje podmínky slevy.</p>
        <p>Uživatel se při nákupu rozhoduje podle vlastního uvážení a aktuálních informací prodejce. Šetřík není zárukou správnosti konkrétního nákupního rozhodnutí.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>9. Esterka a automatizované přehledy</h2>
        <p>Esterka je digitální funkce Šetříku pro vyhledávání a vysvětlování dostupných dat. Její výstupy jsou automatizované nebo jinak připravené informační přehledy, nikoli individuální nákupní, zdravotní, výživové, právní či finanční poradenství.</p>
        <p>Odpovědi mohou obsahovat chyby nebo být neúplné; nezaručují cenu, dostupnost, vhodnost výrobku ani budoucí vývoj nabídky. Složení, alergeny, trvanlivost a vhodnost potraviny je třeba ověřit na obalu, u výrobce nebo obchodníka.</p>
        <p>Pokud bude Esterka využívat generativní umělou inteligenci, bude to odpovídajícím způsobem uvedeno přímo v jejím rozhraní.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>10. Produktové obrázky a ilustrace</h2>
        <p>Obrázky výrobků mohou být ilustrativní, včetně obrázků vytvořených pomocí umělé inteligence. Ilustrativní obrázek nemusí přesně odpovídat obalu, variantě, značce, množství či skutečnému vzhledu výrobku. Rozhodující jsou údaje o skutečném výrobku u obchodníka.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>11. Uživatelský účet a nákupní seznam</h2>
        <p>Část funkcí může být dostupná bez registrace, další mohou vyžadovat účet. Uživatel může podle dostupných funkcí ukládat nákupní seznamy, sledovat nabídky a nastavovat preference.</p>
        <p>Nákupní seznam je pomocným organizačním nástrojem, nikoli objednávkou či rezervací. Automatické přiřazení položky k nabídce může být nepřesné a uživatel musí ověřit, že výrobek odpovídá jeho požadavkům.</p>
        <p>Uživatel chrání své přihlašovací údaje a nesmí službu využívat k neoprávněnému přístupu ani narušování jejího provozu.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>12. Premium a Zrnka</h2>
        <p>Šetřík může připravovat rozšířené funkce Premium a motivační systém Zrnka. Dokud není zpřístupněna placená služba včetně ceny, rozsahu a podmínek, nejde o nabídku aktivního placeného předplatného.</p>
        <p>Zrnka jsou v současném přípravném režimu motivačními body bez peněžní hodnoty; sama o sobě nezakládají nárok na peníze, slevu, Premium ani konkrétní odměnu. Před spuštěním placené služby nebo skutečně uplatnitelných odměn Provozovatelka zveřejní příslušná pravidla a práva uživatele.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>13. Autorská práva a ochrana databáze</h2>
        <p>Vlastní obsah, grafika, texty, software a jiné původní prvky Šetříku mohou být chráněny právy duševního vlastnictví. Databáze může být při splnění zákonných podmínek chráněna zvláštním právem pořizovatele databáze.</p>
        <p>Bez potřebného oprávnění není dovoleno obcházet bezpečnostní opatření ani neoprávněně hromadně nebo systematicky přebírat či dále zpřístupňovat chráněné části databáze, zejména za účelem její komerční kopie nebo vytvoření konkurenční databáze.</p>
        <p>Provozovatelka může uplatňovat přiměřené limity požadavků a ochranu rozhraní. Zákonná oprávnění, která nelze platně smluvně vyloučit, zůstávají zachována.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>14. Reklama a obchodní spolupráce</h2>
        <p>Šetřík může obsahovat reklamu, sponzorované umístění nebo provizní odkazy. Placené zvýraznění bude zřetelně označeno podle své skutečné povahy a nebude vydáváno za nezávislý důkaz nejnižší ceny.</p>
        <p>Samotné zařazení obchodního řetězce do databáze neznamená partnerství ani placenou spolupráci.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>15. Oznámení chyby a žádosti obchodníků</h2>
        <p>Uživatel, obchodník, výrobce či nositel práv může oznámit nesprávnou cenu, neaktuální nabídku, chybné přiřazení výrobku, problém s obsahem nebo možné porušení práv na e-mail klarka.konecna01@gmail.com. Je vhodné uvést odkaz na konkrétní stránku, popis a případné doklady.</p>
        <p>Provozovatelka podnět prověří a podle výsledku přijme přiměřená opatření, například opravu, omezení dostupnosti nebo odstranění konkrétního obsahu. Zákonná práva oznamovatele zůstávají zachována.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>16. Zrušení účtu a osobní údaje</h2>
        <p>Uživatel může požádat o zrušení účtu a uplatnit práva k osobním údajům prostřednictvím e-mailu klarka.konecna01@gmail.com. Před vyřízením může být přiměřeně ověřena totožnost žadatele.</p>
        <p>Zrušením účtu může skončit přístup k synchronizovaným nákupním seznamům a uloženým funkcím. Výmaz se provádí v zákonném rozsahu; některé údaje mohou být dále uchovány při existenci odpovídajícího zákonného důvodu.</p>
        <p>Podrobnosti jsou uvedeny v dokumentech Ochrana osobních údajů na /soukromi a Cookies na /cookies.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>17. Dostupnost a změny služby</h2>
        <p>Provozovatelka usiluje o řádné fungování služby, ta však může být dočasně nedostupná či omezená v důsledku údržby, technické závady, chyby dodavatele nebo bezpečnostního opatření.</p>
        <p>Službu lze přiměřeně rozvíjet, opravovat a měnit při respektování vzniklých práv uživatelů a právních předpisů.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>18. Odpovědnost</h2>
        <p>Provozovatelka neovládá ceny, skladové zásoby, prodejní podmínky ani jednání obchodních řetězců. Nezaručuje úplnost, správnost či aktuálnost všech údajů ani dosažení určité úspory a nepřebírá odpovědnost za samostatná rozhodnutí obchodníků o cenách, dostupnosti či prodeji.</p>
        <p>Uživatel činí vlastní nákupní rozhodnutí a rozhodující skutečnosti si ověřuje u obchodníka. Odpovědnost Provozovatelky za její vlastní jednání se řídí platnými právními předpisy.</p>
        <p>Žádné ustanovení těchto podmínek nevylučuje ani neomezuje odpovědnost nebo práva spotřebitele v rozsahu, v němž to zákon nepřipouští.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>19. Změny obchodních podmínek</h2>
        <p>Aktuální znění podmínek a datum účinnosti budou zveřejněny na webu. O podstatných změnách týkajících se práv a povinností registrovaných uživatelů budou dotčení uživatelé přiměřeně informováni předem, vyžaduje-li to povaha změny nebo právní předpis.</p>
        <p>Změny podmínek nemohou zpětně odstranit již vzniklá zákonná práva uživatelů.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>20. Závěrečná ustanovení</h2>
        <p>Vztahy se řídí právem České republiky při zachování kogentních práv spotřebitelů. Je-li Česká obchodní inspekce příslušná k mimosoudnímu řešení konkrétního spotřebitelského sporu, může se na ni spotřebitel obrátit prostřednictvím https://coi.gov.cz/.</p>
        <p>Neplatnost či neúčinnost jednotlivého ustanovení sama o sobě neovlivňuje platnost ostatních ustanovení. Provozovatelka: Klára Konečná, IČO 03264181, klarka.konecna01@gmail.com.</p>
      </section>
      <p>© 2026 Šetřík. Všechna práva vyhrazena.</p>
    </div>
  );
}
