# Project Intelligence — pracovní režim Šetříku

Jediný zdroj pravidel: kořenový AGENTS.md. Produktové plány zůstávají v docs/UKOLY.md a existujících dokumentech; provozní postup je docs/deployment-runbook.md. Nepřepisuj je do nové paměti. Profily .github/agents/ jsou volitelné profily Copilotu, ne automaticky spuštění agenti Work.

## Začátek každého úkolu
1. Ověř aktuální větev, commit, požadovaný výsledek, omezení a měřitelná kritéria. Znovu nečti již ověřené nezměněné části.
2. V terminálu v kořeni repozitáře používej:
   - `node scripts/project-intelligence.mjs map` — kompaktní přehled oblastí.
   - `node scripts/project-intelligence.mjs find karty` — nejvýše 30 relevantních cest.
   - `node scripts/project-intelligence.mjs deps <přesná-cesta>` — přímé místní importy a až 30 volajících.
   - `node scripts/project-intelligence.mjs changed HEAD` — změněné sledované soubory v pracovním stromu.
   - `node scripts/project-intelligence.mjs changed <výchozí-commit>` — změny od uloženého výchozího bodu.
   - `node scripts/project-intelligence.mjs stats` — počty nově načtených a znovu použitých blobů.
3. Čti pouze vybrané části souborů a jejich potřebné závislosti. Používej diff, cílené hledání a existující testy. Nemáš-li terminál, použij GitHub tree, vyhledávání cest a diff; neprohlašuj, že skript běžel.
4. Při dokončení zapiš do existujícího PR nebo úkolu: ID, schválené zadání/reference, výchozí a výsledný commit, změněné cesty, provedené kontroly s výsledkem, neúspěšné postupy a další krok. U významného trvalého rozhodnutí přidej odkaz do evidence níže. Nezapisuj citlivá data ani celý chat.

## Kontrola výsledku
Funkční test není vizuální důkaz. U vizuálních změn ukládej schválenou referenci a porovnávej stejný stav a rozměry skutečné aplikace. Chybějící ověření označ jako blokující dokončení; neschválený stav nevydávej za schválený. Dodržuj chráněné oblasti z AGENTS.md. Nespouštěj produkční nasazení ani zápisy do databáze bez oprávnění. Toto jsou pracovní pravidla, nikoliv nová technická blokace sloučení.

## Jak index funguje a co neumí
Bez AI API, instalace závislostí nebo přístupu k síti. Vyžaduje Git a Node. Čte sledované cesty z Git indexu; ignoruje nesledované soubory, tajné konfigurace a oddělené workspaces. Zdrojové importy ukládá podle Git blob SHA do místní cache v Git metadatech (nikoli do commitu). Nový blob se zpracuje, nezměněný se využije z cache. Mapa je obnovena při každém spuštění. Index pracuje se staged verzemi, nikoliv s neuloženými nebo unstaged změnami; ty ověř diffem a případně přímo souborem. Importy jsou heuristické (relativní a @/), nikoliv plný graf běhových nebo databázových závislostí. Cache nepředává interní kontext mezi chaty. Čísla blobsRead/blobsReused měří zpracování zdrojů nástrojem, nikoliv tokeny ChatGPT. Na novém klonu je cache studená.

## Evidence trvalých rozhodnutí a zkušeností
| ID | Závazné rozhodnutí / zkušenost | Zdroj / stav |
|---|---|---|
| PI-001 | Upřednostnit deterministický index před novými placenými AI agenty. Neměnit aplikaci ani produkci v tomto úkolu. | Schválený rozsah 2026-12-15; větev chore/project-intelligence |
| PI-002 | Build a nasazení nejsou důkaz shody s designem; chybějící porovnání odpovídajících stavů blokuje označení za hotové. | Požadavek vlastníka; vizuální CI zatím není součástí tohoto indexeru |
| PI-003 | Aktuálním provozním zdrojem pravdy pro nasazování je deployment-runbook a CI; README obsahuje starší zmínky o Vercelu. | docs/deployment-runbook.md, .github/workflows/ci.yml |

## Ověření a běžné kontroly

`npm run test:project-intelligence` spustí izolované testy v dočasných Git repozitářích bez síťových požadavků, přístupu k aplikaci nebo Supabase. Stávající `npm test` je spouští po Vitestu; nevzniká nová CI úloha. Testy ověřují studenou a teplou cache, aktualizaci jednoho změněného blobu, obě strany závislostí, hledání cest, vyloučení tajné konfigurace a odděleného parseru, zobrazení unstaged změn a čistotu indexu. Dne 2026-12-15 prošly oba izolované testy v Node 22.16.0 nad totožnými Git bloby skriptu a testu. Celá aplikační CI a spuštění indexeru nad plným klonem Šetříku v této fázi neproběhly. Větev není sloučena.
