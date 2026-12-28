# MASTER_PLAN – trvalé zadání Šetříku

Toto je kanonické zadání vlastníka z 28. 12. 2026. Při běžném pokračování čti nejdříve `NEXT_TASK.md` a `IMPLEMENTATION_STATUS.md`; tento soubor jen při změně rozsahu nebo nejasnosti. Dodržuj také AGENTS.md a project/ledger.json.

# ŠETŘÍK – KOMPLETNÍ DOKONČENÍ AUTOMATIZACE A PRODUKČNÍ NASAZENÍ

Pracuj jako seniorní full-stack vývojář, datový inženýr, specialista na OCR, AI extrakci dat a automatizaci.

Tvým úkolem je dokončit existující Šetřík do plně funkčního produkčního stavu s funkcionalitou srovnatelnou s Cenito.cz.

Nechci další analýzy, obecné návrhy ani sliby. Chci skutečné změny kódu, funkční automatizaci, testy, commity a produkční nasazení.

## 1. EXISTUJÍCÍ INFRASTRUKTURA

- https://github.com/Goshief/setrik-cz
- https://github.com/Goshief/leaflet-review-app
- Supabase: qeemacnpokbklmmyidet
- Vercel
- Cloudflare
- Produkční web: https://setrik.cz

Nejdříve důkladně projdi oba repozitáře, databázovou strukturu, existující kolektory, parsery, plánované úlohy, čtečku letáků a nákupní košík.

Opravuj existující systém. Nevytvářej novou aplikaci, nový projekt ani paralelní databázi.

Zachovej funkční Lidl parser, ověřená data a všechny již fungující části.

## 2. ZÁVAZNÁ PODMÍNKA – ŽÁDNÉ NOVÉ PLACENÉ SLUŽBY

Celé řešení musí fungovat bez nových předplatných a dodatečných poplatků za API.

Nepoužívej placené OpenAI API, Google Cloud Vision API ani jiné placené externí služby.

Využívej existující infrastrukturu a vhodné bezplatné open-source nástroje:

- PaddleOCR – OCR textu, cen a souřadnic.
- Tesseract OCR – záložní OCR.
- PDF.js nebo PyMuPDF – zpracování PDF.
- OpenCV – analýza rozložení stránek a produktových oblastí.
- Ollama – lokální AI modely.
- Vhodný bezplatný multimodální model s podporou obrazové analýzy.
- RapidFuzz – párování produktů.
- Playwright – získávání veřejných dynamických katalogů a testování.
- Zod – validace strukturovaných dat.
- Supabase – existující databáze.
- Vercel a Cloudflare – existující infrastruktura.

Nevynucuj instalaci všech nástrojů, pokud existující řešení poskytuje stejnou funkčnost.

Výpočetně náročné OCR a lokální AI provozuj na dostupném vlastním počítači nebo jiném již dostupném výpočetním prostředí. Vercel používej pro vhodné lehké úlohy a orchestraci.

Pokud lokální počítač není dostupný, úlohy musí bezpečně čekat ve frontě a pokračovat po jeho připojení.

Respektuj limity existujících služeb. Bez mého výslovného souhlasu neaktivuj žádnou placenou službu ani nezvyšuj tarif.

## 3. INSPIRACE CENITO

Cenito kombinuje online produktové katalogy, akční letáky, účtenky a AI párování produktů.

Jejich přesný interní algoritmus není veřejně potvrzený. Nevymýšlej si jejich implementaci.

Vytvoř vlastní funkční řešení využívající stejné obecné principy, ale bez placených API.

Výsledkem musí být jeden propojený systém, nikoliv několik nezávislých experimentálních parserů.

## 4. POVINNÉ POKRYTÍ ŘETĚZCŮ

Automatické letáky všech devíti řetězců:

- Lidl
- Kaufland
- Albert
- Penny
- Billa
- Tesco
- Globus
- Rossmann
- Teta

Online produktové katalogy a nabídky podle dostupnosti veřejných dat:

- Lidl
- Kaufland
- Albert
- Penny
- Billa
- Tesco
- Globus
- Rossmann
- Teta
- Rohlík.cz
- Košík.cz
- dm

U každého obchodu identifikuj skutečné dostupné zdroje.

Nevymýšlej ceny, produkty ani neexistující API. Respektuj podmínky používání zdrojů a jejich technická omezení.

## 5. AUTOMATICKÉ ZÍSKÁVÁNÍ LETÁKŮ

Oprav existující kolektory všech devíti řetězců.

Automaticky:

- Vyhledávej aktuální a připravované letáky.
- Získávej originální PDF nebo obrázky jednotlivých stránek.
- Rozpoznávej platnost, region a typ letáku.
- Odstraňuj duplicity.
- Ukládej náhledy, stránky a originální zdroje.
- Zveřejňuj platné letáky bez čekání na dokončení parseru.
- Opakuj neúspěšné požadavky.
- Archivuj neplatné letáky.

Chyba jednoho řetězce nesmí zastavit ostatní.

Oprav existující mechanismy opakovaného zpracování neúspěšných a neúplných dokumentů.

## 6. UNIVERZÁLNÍ HYBRIDNÍ PARSER LETÁKŮ

Zachovej funkční specializovaný Lidl parser.

Pro všechny ostatní řetězce vytvoř společnou extrakční vrstvu využívající existující parsery a specifická pravidla jednotlivých obchodů.

Postup zpracování:

1. Extrakce textové vrstvy PDF.
2. Analýza rozložení stránky.
3. OCR pomocí PaddleOCR.
4. Záložní OCR pomocí Tesseract.
5. Rozpoznání produktových oblastí a cen.
6. Lokální multimodální AI analýza nejednoznačných případů.
7. Převod výsledků do jednotného JSON Schema.
8. Validace proti originálnímu letáku.
9. Párování s existujícím produktovým katalogem.

Rozšiř existující mechanismus LEAFLET_VISION_RECOVERY tak, aby využíval bezplatnou lokální obrazovou analýzu.

U každého produktu extrahuj:

- Název a značku.
- Variantu.
- Gramáž a objem.
- Počet kusů.
- EAN, pokud je dostupný.
- Běžnou cenu.
- Akční cenu.
- Klubovou cenu.
- Jednotkovou cenu.
- Podmínky akce.
- Minimální množství.
- Platnost od a do.
- Řetězec a region.
- Identifikátor letáku.
- Číslo stránky.
- Souřadnice produktové oblasti.
- Zdrojový obrázek.
- Důkaz správnosti extrakce.
- Stav validace.

Nikdy nevymýšlej chybějící údaje.

## 7. ONLINE PRODUKTOVÉ KATALOGY

Dokonči existující katalogové kolektory a doplň chybějící zdroje.

Používej podle dostupnosti:

- Oficiální veřejná API.
- Produktové JSON.
- JSON-LD.
- Veřejné HTML katalogy.
- Playwright pro dynamické stránky.

Získávej:

- Názvy produktů.
- Značky.
- Varianty.
- Gramáže.
- EAN.
- Obrázky.
- Běžné ceny.
- Akční ceny.
- Klubové ceny.
- Dostupnost.
- Lokalitu.
- Čas poslední aktualizace.

Důsledně rozlišuj ceny online a ceny kamenných prodejen.

Online cenu nepovažuj automaticky za cenu v kamenném obchodě.

Implementuj pravidelnou aktualizaci, inkrementální synchronizaci, historii cen a deduplikaci.

Upřednostňuj strukturovaná produktová data před náročnou obrazovou analýzou.

## 8. SPOLEČNÁ PRODUKTOVÁ DATABÁZE

Propoj letákové nabídky a online katalogy do existujícího datového modelu Supabase.

Párování produktů prováděj postupně:

1. Přesná shoda EAN.
2. Normalizace názvů a značek.
3. Kontrola gramáže, objemu a varianty.
4. RapidFuzz a další vhodné metody podobnosti.
5. Lokální AI posouzení nejednoznačných případů.

Neslučuj různé varianty nebo gramáže jako identické produkty.

Rozlišuj identické produkty od vzájemně nahraditelných produktů.

Zachovej historii cen, původ dat a důkazy správnosti.

## 9. AUTOMATICKÁ VALIDACE A PUBLIKOVÁNÍ

Odstraň závislost na plošném ručním schvalování.

Automaticky publikuj nabídky, které splní ověřitelné validační podmínky.

Kontroluj:

- Správnost názvu a ceny.
- Shodu ceny se zdrojovým obrázkem.
- Gramáž a jednotkovou cenu.
- Platnost nabídky.
- Klubové podmínky.
- Množstevní podmínky.
- Regionální omezení.
- Duplicity.
- Konflikty mezi zdroji.

Nejednoznačné nabídky pošli do karantény a automaticky je znovu zpracuj alternativní metodou.

Ruční kontrolu vyžaduj pouze u skutečně nejednoznačných případů.

Nevypínej bezpečnostní kontroly pouze kvůli zvýšení počtu publikovaných produktů.

## 10. INTERAKTIVNÍ ČTEČKA LETÁKŮ

Dokonči existující čtečku na setrik.cz.

U všech devíti řetězců musí fungovat:

- Zobrazení všech stránek.
- Listování.
- Přibližování.
- Mobilní zobrazení.
- Rychlé načítání.
- Klikací oblasti ověřených produktů.
- Zobrazení názvu, ceny a podmínek.
- Přidání produktu do nákupního košíku.
- Porovnání ceny s ostatními obchody.

Čtečka musí zobrazovat platný leták i tehdy, když produktová extrakce ještě není dokončena.

Souřadnice produktových oblastí ukládej normalizovaně, aby klikací oblasti fungovaly při různých velikostech obrazovky.

## 11. CHYTRÝ NÁKUPNÍ KOŠÍK

Dokonči existující košík ve třech režimech srovnatelných s Cenitem:

A. Nejlevnější kompletní nákup v jednom kamenném obchodě.

B. Nejlevnější kompletní online nákup.

C. Nejlevnější kombinace více obchodů.

Zohledni:

- Požadované množství.
- Velikost balení.
- Jednotkové ceny.
- Klubové karty.
- Množstevní akce.
- Dostupnost.
- Lokalitu.
- Platnost nabídek.
- Známé poplatky za online nákup.

Chybějící produkty nesmí být počítány jako nulová cena.

Neúplný košík nesmí být označen jako nejlevnější kompletní nákup.

Zobrazuj transparentní rozpis produktů, cen, obchodů a případných náhrad.

## 12. ÚČTENKY JAKO DOPLŇKOVÝ ZDROJ

Využij existující funkcionalitu účtenek, pokud je dostupná.

Pro OCR účtenek používej stejnou bezplatnou OCR a lokální AI infrastrukturu.

Účtenky využívej k ověřování a doplňování cen kamenných prodejen.

Rozlišuj historickou cenu z účtenky od aktuální ověřené ceny.

Chraň osobní údaje zákazníků.

Účtenky nesmí blokovat dokončení hlavní automatizace letáků a online katalogů.

## 13. JEDINÝ SPOUŠTĚCÍ PŘÍKAZ

Implementuj skutečně funkční příkaz:

`npm run leaflets:all`

Tento příkaz musí spustit kompletní orchestraci:

- Synchronizaci všech letáků.
- Synchronizaci online katalogů.
- Extrakci produktů.
- OCR.
- Lokální AI analýzu.
- Validaci.
- Párování produktů.
- Publikování.
- Aktualizaci dat chytrého košíku.
- Výsledný report.

Napoj stejnou orchestraci na existující plánované úlohy.

Použij trvalou frontu, checkpointy, obnovitelné dávky a omezenou paralelizaci.

Opakované spuštění nesmí vytvářet duplicity.

Chyba jednoho obchodu nesmí zastavit ostatní.

Pokud je lokální výpočetní prostředí vypnuté, bezpečně ulož čekající úlohy a pokračuj po jeho opětovném připojení.

## 14. MONITORING A AUTOMATICKÉ OPRAVY

Pro každý řetězec eviduj:

- Poslední úspěšnou synchronizaci.
- Počet nalezených letáků.
- Počet zpracovaných stránek.
- Počet extrahovaných produktů.
- Počet publikovaných nabídek.
- Počet online produktů.
- Počet položek v karanténě.
- Chyby.
- Stáří cenových dat.
- Stav fronty.
- Dobu zpracování.

Automaticky opakuj neúspěšné úlohy.

Zabraň opakovanému zpracování nezměněných dokumentů.

Chraň Supabase před nadměrným počtem zápisů, duplicitami a přetížením.

Nevytvářej další placený monitoring.

## 15. TESTOVÁNÍ

Použij skutečné aktuální letáky a dostupné online katalogy všech uvedených řetězců.

Otestuj:

- Získávání letáků.
- Úplnost stránek.
- Správnost extrahovaných cen.
- Gramáže a jednotkové ceny.
- Klubové a množstevní nabídky.
- Klikací oblasti.
- Párování produktů.
- Automatické publikování.
- Všechny tři režimy košíku.
- Opakované spuštění.
- Obnovu přerušeného zpracování.
- Výpadky jednotlivých zdrojů.
- Provoz bez placených API.

Proveď regresní test funkčního Lidlu.

Přesnost extrakce ověř proti originálním letákům na reprezentativních vzorcích všech řetězců. Dolož naměřené výsledky.

## 16. PRODUKČNÍ NASAZENÍ

Po úspěšných testech:

- Vytvoř skutečné commity.
- Proveď bezpečné databázové migrace, pokud jsou nutné.
- Nasaď ověřené změny do existující produkce.
- Ověř plánované automatizace.
- Ověř funkčnost přímo na setrik.cz.
- Zachovej možnost návratu k předchozí funkční verzi.

Nepovažuj úspěšný build nebo deployment za důkaz správného fungování celé automatizace.

Ověř skutečné výsledky v databázi i na veřejném webu.

## 17. PODMÍNKY DOKONČENÍ

Úkol není hotový, dokud není ověřeno:

- Všech devět řetězců má funkční automatické získávání letáků.
- Všechny dostupné stránky se zobrazují ve čtečce.
- Ověřené produkty mají správné ceny a klikací oblasti.
- Online katalogy jsou pravidelně aktualizované podle dostupnosti zdrojů.
- Produkty jsou správně párovány.
- Nabídky jsou automaticky validovány a publikovány.
- Chytrý košík funguje ve všech třech režimech.
- Jediný příkaz spouští kompletní automatizaci.
- Plánované úlohy nevyžadují každodenní ruční zásah.
- Lidl zůstává funkční.
- Nevznikají duplicity.
- Produkční databáze není přetěžována.
- Nevznikají nové poplatky za API ani předplatná.

Pokud některý zdroj není dostupný nebo existující bezplatná infrastruktura nestačí, dolož konkrétní překážku a využij dostupnou alternativu.

Nikdy neoznačuj nefunkční část za dokončenou.

## 18. ZÁVĚREČNÝ REPORT

Předlož skutečné výsledky každého řetězce:

- Počet aktuálních letáků.
- Počet zpracovaných stránek.
- Počet extrahovaných produktů.
- Počet publikovaných nabídek.
- Počet online produktů.
- Počet položek v karanténě.
- Naměřenou přesnost extrakce.
- Stav interaktivní čtečky.
- Stav chytrého košíku.
- Stav automatizace.
- Zbývající konkrétní chyby.
- Odkazy na commity.
- Výsledky testů.
- Produkční nasazení.
- Skutečné dodatečné provozní náklady.

## ZÁVĚREČNÁ INSTRUKCE

Začni skutečnou prací v existujících repozitářích.

Nezastavuj se po analýze, vytvoření plánu nebo opravě jediného řetězce.

Pracuj systematicky přes všechny uvedené části. Po každé etapě ulož stav práce do repozitáře, aby bylo možné pokračovat i po přerušení relace.

Pokud je nutný můj zásah, požaduj pouze konkrétní nezbytnou akci a mezitím pokračuj v ostatních dostupných částech.

Cílem je kompletní, spolehlivý a automatizovaný Šetřík s funkcionalitou srovnatelnou s Cenitem, bez nových placených služeb.
