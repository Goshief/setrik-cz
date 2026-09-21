import type { Metadata } from "next";
import Link from "next/link";
import styles from "../podminky/podminky.module.css";

export const metadata: Metadata = { title: "Ochrana osobních údajů", alternates: { canonical: "/soukromi" } };

export default function SoukromiPage() {
  return (
    <div className={styles.page}>
      <Link href="/" className={styles.back}>← Zpět na úvod</Link>
      <h1 className={styles.title}>Informace o ochraně osobních údajů</h1>
      <p className={styles.updated}>Znění ze dne 21. 9. 2026</p>
      <section className={styles.section}>
        <h2 className={styles.h2}>Správce</h2>
        <p>Klára Konečná, IČO 03264181, Bohdalice-Pavlovice 65, 683 41 Bohdalice-Pavlovice, Česká republika. O právech souvisejících s osobními údaji můžete požádat prostřednictvím kontaktního kanálu uvedeného v aplikaci. Před spuštěním registrace musí provozovatel zveřejnit také funkční kontaktní e-mail.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>Jaká data může služba zpracovávat</h2>
        <p>Při používání účtu jde zejména o e-mail a identifikátor účtu, uložené nákupní seznamy, sledované nabídky, Zrnka a jejich historii. Při dobrovolném povolení polohy jde o údaje potřebné k vyhledání okolních prodejen. Při komunikaci s Esterkou může být zpracován obsah vašeho dotazu. Provozní a bezpečnostní záznamy mohou obsahovat technické údaje o požadavcích na službu.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>Účely a právní základy</h2>
        <p>Údaje nutné pro účet a zvolené funkce se používají k poskytování služby (čl. 6 odst. 1 písm. b GDPR). Nezbytné bezpečnostní záznamy lze zpracovávat k ochraně služby na základě oprávněného zájmu, je-li přiměřený (čl. 6 odst. 1 písm. f GDPR). Nepovinná marketingová sdělení podléhají samostatnému zákonnému režimu a případně souhlasu. Povolení geolokace v prohlížeči je dobrovolné a lze je změnit v nastavení zařízení.</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>Uchování, příjemci a práva</h2>
        <p>Údaje účtu a seznamů se uchovávají po dobu potřebnou k poskytování zvolených funkcí, není-li nutné další uchování podle zákona nebo kvůli vyřízení nároku. Při provozu mohou údaje zpracovávat dodavatelé infrastruktury, databáze a dalších skutečně zapojených služeb na základě příslušných smluv. Máte právo požádat o přístup, opravu, výmaz, omezení zpracování, přenositelnost tam, kde se uplatní, a vznést námitku. Souhlas lze odvolat. Stížnost lze podat u Úřadu pro ochranu osobních údajů (uoou.gov.cz).</p>
      </section>
      <section className={styles.section}>
        <h2 className={styles.h2}>Cookies a místní úložiště</h2>
        <p>Nezbytné technologie zajišťují přihlášení, bezpečnost a zvolené funkce. Zrnka mohou být dočasně uložena lokálně v prohlížeči. Volitelné analytické či reklamní technologie, pokud vyžadují souhlas, nesmějí být spuštěny před jeho udělením. Před nasazením je nutné doplnit konkrétní seznam dodavatelů, technologie, doby uchování a případná předání mimo EHP podle skutečné produkční konfigurace.</p>
      </section>
    </div>
  );
}
