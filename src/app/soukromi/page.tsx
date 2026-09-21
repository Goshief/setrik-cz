import type { Metadata } from "next";
import Link from "next/link";
import styles from "../podminky/podminky.module.css";

export const metadata: Metadata = {
  title: "Ochrana osobních údajů a cookies",
  description: "Podrobnosti o účtech, seznamu, sledovaných nabídkách, cookies, analytice a právech uživatelů Šetříku.",
  alternates: { canonical: "/soukromi" },
};

export default function SoukromiPage() {
  return (
    <div className={styles.page}>
      <Link href="/" className={styles.back}>← Zpět na úvod</Link>
      <h1 className={styles.title}>Ochrana osobních údajů a cookies</h1>
      <p className={styles.updated}>Rozšířený pracovní text ze dne 21. 9. 2026. Identifikace správce, smluvní nastavení dodavatelů a některé retenční doby stále čekají na potvrzení provozovatelem; nejde proto o konečnou úplnou informační povinnost.</p>

      <section className={styles.section}>
        <h2 className={styles.h2}>1. Správce a kontakt pro vaše práva</h2>
        <p>Za zpracování osobních údajů v rámci služby Šetřík odpovídá její skutečný provozovatel (správce osobních údajů). <strong>Přesná identifikace správce, doručovací adresa a funkční kontaktní e-mail nejsou v projektové dokumentaci potvrzené a před finálním vydáním musí být doplněny.</strong> Není správné zaměnit jméno účtu na GitHubu nebo doménu za právní identitu správce.</p>
        <p>Na tomto místě bude uveden také kontakt pověřence pro ochranu osobních údajů, bude-li pro provozovatele ustanoven. Do doplnění přímého kontaktu nelze tento text považovat za úplné poučení o uplatňování práv. Provozovatel musí zajistit přijímání žádostí o přístup, opravu, výmaz, omezení, námitku a přenositelnost.</p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>2. Jaké údaje zpracováváme</h2>
        <ul className={styles.summaryList}>
          <li><strong>Účet a přihlášení:</strong> e-mail, identifikátor účtu, autentizační a relační údaje; heslo je předáváno autentizační službě, nikoli zobrazováno veřejně.</li>
          <li><strong>Vámi zvolené funkce:</strong> synchronizované nákupní seznamy, položky a množství, sledované produkty a upozornění, oblíbené obchody, případně košíky a nákupní plány.</li>
          <li><strong>Provoz a bezpečnost:</strong> identifikátory relací, čas a stav požadavků, v některých technických záznamech IP adresa, user agent a chybové údaje.</li>
          <li><strong>Používání nabídek:</strong> zobrazení a kliknutí, vybrané obchody, signály pro řazení nabídek, interní identifikátor návštěvníka a události související s doporučeními; jejich skutečné spouštění se liší podle typu události a souhlasu.</li>
          <li><strong>Poloha a mapa:</strong> místo nebo souřadnice, které zadáte při hledání prodejen či adres. Nejde samo o sobě o požadavek na nepřetržité sledování polohy.</li>
          <li><strong>Údaje v zařízení:</strong> místně uložené seznamy, watchlist, volba analytiky a technické identifikátory pro přihlášení nebo kontinuitu práce.</li>
        </ul>
        <p>Položky nákupního seznamu mohou obsahovat i vámi zadaný volný text. Nezadávejte do něj údaje, které nejsou pro nákup potřeba.</p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>3. Účely a právní základy</h2>
        <p>Účet, přihlášení a vámi vyžádanou synchronizaci údajů provozujeme pro poskytování požadované služby; u registrovaného účtu přichází v úvahu nezbytnost pro plnění smlouvy podle čl. 6 odst. 1 písm. b) GDPR. Pro ochranu aplikace proti zneužití a řešení chyb přichází v úvahu oprávněný zájem podle čl. 6 odst. 1 písm. f) GDPR; jeho konkrétní vyvážení a přesný rozsah provozních záznamů musí správce potvrdit.</p>
        <p>Volitelnou klientskou analytiku Šetříku zapínáme až po vašem aktivním souhlasu v nastavení soukromí. Souhlas lze odvolat stejně snadno, jak byl udělen, bez vlivu na zákonnost zpracování před odvoláním. Bez souhlasu zůstává tato volitelná část vypnutá. Technické zpracování nezbytné pro službu a bezpečnostní logy se tímto přepínačem nevypínají; nelze je vydávat za volitelnou analytiku.</p>
        <p>Přesná matice právních základů pro všechny serverové události, ochranu před zneužitím a případné zákonné povinnosti je před finálním vydáním předmětem ověření podle skutečného provozu. Tento pracovní text žádný další právní základ nepředstírá.</p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>4. Kdo může údaje obdržet</h2>
        <p>Ve zdrojovém kódu a konfiguraci jsou doloženy tyto služby: <strong>Supabase</strong> pro přihlášení, databázi a úložiště (projekt v regionu EU West / Irsko); <strong>Cloudflare</strong> pro doručování webu prostřednictvím Workers, obrazové služby a provozní observabilitu; <strong>Mapy.com API</strong> pro adresní návrhy, geokódování a mapové podklady. Při použití mapového vyhledávání server předává poskytovateli map požadovaný dotaz či souřadnice a referer.</p>
        <p>Toto je <strong>technicky zjištěný seznam, ne smluvně potvrzený úplný seznam zpracovatelů</strong>. Přesná smluvní entita, role, další subdodavatelé, případné e-mailové služby, úrovně přístupu a doby uchování musí být porovnány s aktivními produkčními účty a smlouvami. Odkazem na jinou stránku můžete přejít ke službě třetí osoby s vlastními pravidly.</p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>5. Cookies a místní úložiště</h2>
        <ul className={styles.summaryList}>
          <li><strong>Přihlášení:</strong> technické cookies autentizační relace Supabase, potřebné pro přístup k účtu.</li>
          <li><strong>Identifikátory relace:</strong> v kódu je uveden <code>setrik_home_viewer</code> a <code>cart_session</code>; u cookie vytvořené společnou funkcí pro session memory je nastavena maximální doba 30 dní. To <strong>není</strong> doba uchování serverových událostí.</li>
          <li><strong>Seznamy a sledované nabídky:</strong> v prohlížeči se používají mimo jiné klíče <code>setrik_shopping_list_v1</code> a <code>setrik_watchlist_v1</code>; v kódu existují také pomocné cookie klíče <code>setrik_shopping_list_hints</code> a <code>setrik_watchlist_ids</code>.</li>
          <li><strong>Volba soukromí:</strong> klíč localStorage <code>setrik_privacy_choice_v1</code> uchovává přijetí nebo odmítnutí volitelné analytiky.</li>
        </ul>
        <p>LocalStorage obvykle zůstává do smazání uživatelem, aplikací nebo prohlížečem; automatické časové vymazání všech zde uvedených položek není v kódu ověřené. Úplný produkční seznam a skutečné expirace cookies musí potvrdit test síťových odpovědí a úložiště prohlížeče.</p>
        <p>V panelu „Nastavení soukromí“ lze volitelnou analytiku povolit, odmítnout nebo dřívější souhlas odvolat. Bez volby nebo při nemožnosti přečíst uložené nastavení se volitelná analytika nepovolí. Odmítnutí nebrání běžnému prohlížení nabídek.</p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>6. Jak dlouho údaje uchováváme</h2>
        <p>Pro identifikátor session memory je v kódu nastavena maximální životnost cookie <strong>30 dní</strong>. Nejde o souhrnnou retenční lhůtu pro nákupní seznamy, databázové události, zálohy ani logy. U lokálních seznamů a volby soukromí není v kontrolovaném kódu doložené centrální automatické vypršení.</p>
        <p><strong>Konkrétní doby uchování účtů, položek, watchlistů, košíků, analytických událostí, IP adres, auditů, databázových záloh a záznamů jednotlivých poskytovatelů ještě nebyly potvrzeny.</strong> Správce musí u každé kategorie stanovit okamžik začátku lhůty, její délku nebo objektivní kritéria, skutečné vynucování výmazu a režim obnovy záloh. Pouhé vypnutí účtu není důkazem odstranění všech vazeb.</p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>7. Předávání mimo Evropský hospodářský prostor</h2>
        <p>Primární projekt Supabase je nakonfigurovaný v evropském regionu. To však samo o sobě neprokazuje, že k údajům nemá přístup poskytovatel nebo subdodavatel mimo EHP. Konkrétní mezinárodní předání, rozhodnutí o odpovídající ochraně, případné standardní smluvní doložky a způsob získání jejich kopie <strong>musí správce ověřit ve smlouvách a aktivní konfiguraci</strong>; do té doby nelze prohlásit, že k žádnému předávání mimo EHP nedochází.</p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>8. Zrušení účtu a výmaz údajů</h2>
        <p>Právo žádat výmaz existuje i bez tlačítka v aplikaci a není absolutní: některé údaje lze uchovat, je-li k tomu platný zákonný důvod. <strong>Samoobslužný, úplný a ověřený výmaz účtu zatím není aktivovaný.</strong> Samotné odstranění uživatele z přihlašovací služby nemusí vymazat watchlist, události, košíky, lokální záznamy a zálohy. Před případným spuštěním funkce musí být dokončen bezpečný postup ověření totožnosti, vlastnictví záznamů a nezávislý test.</p>
        <p>Provozovatel musí před finálním vydáním zveřejnit funkční kontaktní kanál pro žádosti o výmaz a ostatní práva. S požadavkem se nesmí čekat na dokončení samoobslužného tlačítka; doručenou žádost je třeba individuálně vyřídit a vysvětlit případné zákonné výjimky.</p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>9. Vaše práva a vyřizování žádostí</h2>
        <p>Podle okolností máte právo na přístup k údajům, jejich opravu a doplnění, výmaz, omezení zpracování, přenositelnost a námitku proti zpracování založenému na oprávněném zájmu. Souhlas s volitelnou analytikou můžete kdykoli odvolat v „Nastavení soukromí“. Máte také právo podat stížnost u <a href="https://uoou.gov.cz/" target="_blank" rel="noopener noreferrer">Úřadu pro ochranu osobních údajů</a>.</p>
        <p>O řádné žádosti je třeba informovat bez zbytečného odkladu, zpravidla nejpozději do jednoho měsíce od doručení; ve složitějších případech může zákonná lhůta po včasném oznámení důvodů běžet o další dva měsíce. Je-li to potřeba, může správce požadovat přiměřené doplňující ověření totožnosti.</p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>10. Poskytnutí údajů a automatizované vyhodnocování</h2>
        <p>Bez nezbytných přihlašovacích údajů nelze vytvořit a používat registrovaný účet; běžné prohlížení veřejných nabídek nemá být podmíněno souhlasem s volitelnou analytikou. Vyplnění seznamu, sledování nabídek a zadání polohy je dobrovolné pro příslušnou funkci. Poskytnutí volitelných údajů pro tyto funkce není samo o sobě obecnou zákonnou povinností.</p>
        <p>Šetřík používá automatizované řazení a doporučování nabídek podle dostupných údajů a signálů používání. Zda se v některé části služby uplatňuje automatizované rozhodování podle čl. 22 GDPR s právními nebo obdobně významnými účinky, musí správce ještě ověřit; takové účinky zde bez důkazu netvrdíme ani je nepopíráme.</p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>11. Marketing a změny zásad</h2>
        <p>Souhlas s volitelnou analytikou není souhlasem se zasíláním obchodních sdělení. Případné budoucí zasílání reklamy vyžaduje samostatné posouzení právních podmínek a odpovídající možnost odhlášení.</p>
        <p>Podstatné změny zpracování musí být uživateli vhodně sděleny před použitím nových údajů či účelů. Změna účelu, pro který byl udělen souhlas, může vyžadovat nové rozhodnutí uživatele. Tento text bude nahrazen ověřenou verzí po doplnění chybějících skutečností.</p>
        <p>Podklady k technickému auditu: <Link href="/podminky">Podmínky užívání</Link>. Právní text se nesmí považovat za hotový jen proto, že prošlo sestavení webu.</p>
      </section>
    </div>
  );
}
