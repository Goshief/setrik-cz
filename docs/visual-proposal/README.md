# Šetřík — Marketing Design Lab

**Stav: návrh ke schválení, nikoli nasazená produkční funkce.**

Otevři `index.html` v prohlížeči (na GitHubu vyber Download raw file). Soubor funguje samostatně, bez instalace, internetu, přihlášení a databáze. Obsahuje modelové ceny a místní stav pouze během návštěvy. Skutečné fotky kategorií jsou převzaté z existujících prostředků Šetříku, nikoli fotografie konkrétních nabízených výrobků.

## Design

- Světlé neutrální pozadí, jedna zelená pro kladný cenový rozdíl, modrá pro akce, žlutá pro čekání, červená pro negativní stavy nebo uložené srdce.
- Domov: lokalita, karta možného cenového rozdílu, rychlé hledání, Esterka, průběžně procházené nabídky, odměny a plán nákupu.
- Mobil: dva sloupce produktů a spodní navigace; desktop: širší grid a kontextové boční karty.
- Krátké animace vstupu, reakce na přidání, pohyb karet a progress odměn; respektování prefers-reduced-motion.
- Dobrovolné ukládání a sdílení; žádné falešné odpočty ani neomezené přehrávání.
- Žádná garantovaná úspora. Ukázkové scénáře nejsou ceny z aktuálních letáků.

## Banky pro následnou integraci po schválení

| Oblast | Kandidát | Komponenta |
|---|---|---|
| Základ UI | [shadcn/ui](https://ui.shadcn.com/docs/components) | Card, Dialog, Tabs, Badge, Button, Sheet |
| Jemné motion efekty | [React Bits](https://reactbits.dev/) | vybraný textový nebo kartový efekt, jen v odměnách |
| Progres a číselné animace | [Magic UI](https://magicui.design/docs/components) | Number Ticker, Animated Circular Progress Bar |
| Animace a omezení pohybu | [Motion](https://motion.dev/docs/react-use-reduced-motion) | transition, useReducedMotion |
| Ikony | existující lucide-react | sjednocené ikony místo symbolů demoverze |
| Mapy, AI chat | stávající komponenty projektu před novou závislostí | zachovat data a existující chování |

Samotný prototyp používá čisté HTML, CSS a JavaScript, bez nových balíčků. Před importem konkrétního otevřeného kódu zkontrolovat licenci, velikost a přístupnost; žádná placená šablona není nutná. 

## Ověření a nasazení

- JavaScript byl syntakticky ověřen přes `node --check`.
- Vizuální browser test blokován chybějícím binárním Chromium v pracovním prostředí. Neprohlašovat vizuální ani end-to-end ověření za hotové.
- Jde o izolovanou větev; žádné změny `main`, databáze, prostředí či nasazení. Nebyl nalezen projekt Šetříku ve dostupném Vercelu; živý testovací URL nebyl zřízen.
- Před napojením do existujícího Next.js UI požadujeme explicitní schválení a ověření desktop i mobil.

## Měření po integraci

Měřit první úspěšné vyhledání, přidání první položky, uložené sledování cen, dokončený plán, návrat za 7/30 dní a dobrovolné sdílení. Neoptimalizovat samotný čas v aplikaci na úkor rychlého nákupního rozhodnutí.
