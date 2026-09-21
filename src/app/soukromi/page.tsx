import type { Metadata } from "next";
import Link from "next/link";
import styles from "../podminky/podminky.module.css";

export const metadata: Metadata = {
  title: "Zásady ochrany osobních údajů",
  description: "Informace o zpracování osobních údajů, cookies a vašich právech na Šetříku.",
  alternates: { canonical: "/soukromi" },
};

export default function SoukromiPage() {
  return (
    <div className={styles.page}>
      <Link href="/" className={styles.back}>← Zpět na úvod</Link>
      <h1 className={styles.title}>Zásady ochrany osobních údajů</h1>
      <p className={styles.updated}>Aktualizováno 21. 9. 2026</p>

      <section className={styles.section}>
        <h2 className={styles.h2}>1. Správce osobních údajů</h2>
        <p>Správcem osobních údajů služby Šetřík je <strong>Klára Konečná, IČO 03264181, Bohdalice-Pavlovice 65, 683 41 Bohdalice-Pavlovice, Česká republika</strong>.</p>
        <p>Žádosti týkající se vašich osobních údajů můžete správci doručit písemně na uvedenou adresu. Při žádosti související s účtem uveďte e-mail používaný k přihlášení; nikdy neposílejte heslo.</p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>2. Jaké údaje zpracováváme</h2>
        <ul className={styles.summaryList}>
          <li><strong>Účet a přihlášení:</strong> e-mail, identifikátor účtu a údaje potřebné pro zabezpečené přihlášení.</li>
          <li><strong>Vámi používané funkce:</strong> nákupní seznamy, sledované nabídky, upozornění, preference obchodů, košíky a nákupní plány.</li>
          <li><strong>Provoz a bezpečnost:</strong> identifikátory relací, čas a stav požadavků, případně IP adresa, informace o prohlížeči a chybové záznamy.</li>
          <li><strong>Zobrazení a řazení nabídek:</strong> události zobrazení a kliknutí a související signály pro doporučování obsahu.</li>
          <li><strong>Mapa a poloha:</strong> zadaný adresní dotaz nebo souřadnice při hledání prodejen.</li>
          <li><strong>Údaje ve vašem zařízení:</strong> lokální seznamy, sledované produkty a nastavení soukromí.</li>
        </ul>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>3. Účely a právní základy</h2>
        <p>Údaje potřebné k vedení účtu a fungování vámi zvolených funkcí používáme k poskytování služby podle čl. 6 odst. 1 písm. b) GDPR. Technické záznamy potřebné pro ochranu služby, řešení chyb a prevenci zneužití zpracováváme v nezbytném a přiměřeném rozsahu na základě oprávněného zájmu podle čl. 6 odst. 1 písm. f) GDPR.</p>
        <p>Volitelná klientská analytika se zapíná pouze po vašem souhlasu podle čl. 6 odst. 1 písm. a) GDPR. Souhlas můžete kdykoli odvolat v „Nastavení soukromí“. Odmítnutí nebrání běžnému prohlížení nabídek.</p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>4. Poskytovatelé technických služeb</h2>
        <p>Šetřík využívá <strong>Supabase</strong> pro přihlášení, databázi a úložiště, <strong>Cloudflare</strong> pro doručování a provoz webu a <strong>Mapy.com</strong> pro mapové podklady a vyhledávání lokalit. Při použití mapového vyhledávání může být poskytovateli map předán zadaný dotaz nebo souřadnice.</p>
        <p>Hlavní databáze je umístěna v evropském regionu. Přístup poskytovatelů a jejich dalších dodavatelů však může podle konkrétní služby zahrnovat i zpracování mimo Evropský hospodářský prostor, které musí podléhat odpovídajícím právním zárukám.</p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>5. Cookies a místní úložiště</h2>
        <p>Technické cookies používáme pro přihlášení a zachování rozpracované relace. Místní úložiště prohlížeče může uchovávat nákupní seznam, sledované produkty a vaši volbu soukromí. Identifikátor návštěvy vytvořený společnou funkcí pro relaci má nastavenou maximální dobu platnosti cookie 30 dní; údaje uložené místně mohou zůstat do jejich odstranění v prohlížeči.</p>
        <p>Volitelnou analytiku lze přijmout, odmítnout a později změnit prostřednictvím „Nastavení soukromí“ v patičce webu. Nezbytné přihlašovací a bezpečnostní technologie tímto nastavením nevypínáte.</p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>6. Doba uchování</h2>
        <p>Údaje účtu a vámi uložených funkcí uchováváme po dobu potřebnou k poskytování služby, případně po další dobu vyžadovanou právním předpisem nebo nezbytnou pro ochranu oprávněných nároků. Technické a bezpečnostní záznamy uchováváme podle jejich účelu a nastavení příslušného systému; záložní kopie se odstraňují podle cyklu záloh. Doba platnosti cookie není totožná s dobou uchování všech serverových údajů.</p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>7. Vaše práva a zrušení účtu</h2>
        <p>Podle okolností máte právo požádat o přístup k údajům, jejich opravu, výmaz, omezení zpracování nebo přenositelnost a vznést námitku proti zpracování na základě oprávněného zájmu. Souhlas s volitelnou analytikou lze kdykoli odvolat.</p>
        <p>Žádost o zrušení účtu nebo výmaz údajů můžete zaslat písemně správci na adresu uvedenou výše. Žádost vyřídíme po přiměřeném ověření totožnosti; některé záznamy mohou být uchovány, pokud to vyžaduje zákon nebo jiná zákonná výjimka. Samoobslužné smazání všech navázaných údajů jedním kliknutím nyní nenabízíme.</p>
        <p>Na žádost odpovíme bez zbytečného odkladu, zpravidla do jednoho měsíce od doručení. Ve složitějších případech může být lhůta podle GDPR prodloužena; o důvodech vás budeme informovat. Stížnost můžete podat u <a href="https://uoou.gov.cz/" target="_blank" rel="noopener noreferrer">Úřadu pro ochranu osobních údajů</a>.</p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>8. Přenos údajů a aktualizace zásad</h2>
        <p>Poskytovatelé infrastruktury mohou využívat další dodavatele nebo zpracovávat některé údaje mimo Evropský hospodářský prostor. Takové předávání podléhá odpovídajícím zákonným podmínkám a zárukám. Tyto zásady přiměřeně aktualizujeme při změnách funkcí, dodavatelů či právních předpisů.</p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>9. Doporučení a marketing</h2>
        <p>Nabídky mohou být automatizovaně řazeny a doporučovány podle dostupných údajů a použitých funkcí. Souhlas s volitelnou analytikou neznamená souhlas se zasíláním obchodních sdělení.</p>
        <p>Další informace o fungování služby najdete v <Link href="/podminky">Podmínkách užívání</Link>. Podrobná pravidla pro technologie ukládané ve vašem zařízení jsou v <Link href="/cookies">Zásadách používání cookies</Link>.</p>
      </section>
    </div>
  );
}
