# IMPLEMENTATION_STATUS – Šetřík
Aktualizace: 28. 12. 2026. Zdroj pravdy je produkce, Supabase a konkrétní commity, nikoli odhad.

## Ověřená práce
- Penny: import oficiálního sezónního PDF obnoven ([parser #49](https://github.com/Goshief/leaflet-review-app/pull/49)); bezpečné pokračování neúplných stránek [#50](https://github.com/Goshief/leaflet-review-app/pull/50). Druhý pokus stranu 23 automaticky neuzavřel.
- Penny čtečka: [#51](https://github.com/Goshief/leaflet-review-app/pull/51), produkční commit 18f1dc4a2fecae48102021445b3982c696c9ece3. 35 WebP + ready.json, 9.14 MiB. Veřejný leták [27.–31.12.](https://setrik.cz/letaky/3a543930-40c8-4c95-afeb-9b461e301b1e) zobrazuje 35 stránek; první obrázek načten. Strana 23 ručně ověřena jako sortimentní reklama s obecnou cenou od 59,90 Kč, bez ceny konkrétního výrobku. Žádné fiktivní položky.
- [Web #265](https://github.com/Goshief/setrik-cz/pull/265) opravuje pevnou adresu PDF Penny. CI [52377371487](https://github.com/Goshief/setrik-cz/actions/runs/52377371487) úspěšné; sloučeno 56f17ec2f40c9fec399afbbd792d39e53517126c. Produkční nasazení ještě nutno ověřit.
- SEO administrace a aliasy: [#260](https://github.com/Goshief/setrik-cz/pull/260), dříve ověřeny ruční zápis a generátor, 26 variant tatarské omáčky. Google skutečná indexace všech produktů, historické a externí varianty nejsou prokázány.
- Lidl parser a vzhled neměnit.

## Stav Supabase (aktuální a připravované letáky; platnost do >= 28.12.2026 a od <= 4.1.2027)
| Řetězec | Letáky | Stran zpracováno/celkem | Kandidáti | Schválené | Karanténa |
|---|---:|---:|---:|---:|---:|
| Albert | 4 | 106/162 | 328 | 0 | 204 |
| Billa | 1 | 31/32 | 296 | 0 | 121 |
| Globus | 4 | 0/neznámo | 0 | 0 | 0 |
| Kaufland | 2 | 65/68 | 682 | 0 | 682 |
| Lidl | 1 | 48/48 | 270 | 253 | 0 |
| Penny | 1 | 35/35 | 402 | 0 | 267 |
| Rossmann | 1 | 24/24 | 180 | 5 | 134 |
| Tesco | 0 | — | — | — | — |
| Teta | 2 | 32/33 | 271 | 23 | 58 |

Počty nejsou důkazem přesnosti cen ani klikatelnosti. Tesco nemá v tomto okně dokument. Penny: 135 čeká na ověření, 267 v karanténě; 0 schválených, tedy zatím žádné prokázané klikací nabídky.

## Nedokončeno
- [ ] Penny: skutečné produktové bloky, ověření originálu, automatické publikování bez duplicit, živá klikatelnost.
- [ ] Stejné testy pro zbývající řetězce; zachovat specializovaný Lidl.
- [ ] Online katalogy, společné párování, SEO knihovna všech variant a historických produktů.
- [ ] Automatický příkaz npm run leaflets:all, plánování, robustní fronta, lokální bezplatná OCR/AI integrace.
- [ ] Košík A/B/C, účtenky, monitoring, regrese a měření přesnosti, produkční ověření.
- [ ] Google Search Console: potvrdit skutečné indexování URL, nikoli jen sitemapu.

## Rozhodnutí
Kanonická dokumentace je v setrik-cz; skutečné parserové změny v leaflet-review-app. Nemazat produkty, neoznačovat kandidáty za publikované, nevymýšlet ceny. Nulové nové placené služby. Po každé etapě aktualizovat tento soubor a NEXT_TASK.md.
