# IMPLEMENTATION_STATUS – Šetřík
Aktualizace: 28. 12. 2026. Zdroj pravdy je produkce, Supabase a konkrétní commity, nikoli odhad.

## Ověřená práce
- Penny: import oficiálního sezónního PDF obnoven ([parser #49](https://github.com/Goshief/leaflet-review-app/pull/49)); bezpečné pokračování neúplných stránek [#50](https://github.com/Goshief/leaflet-review-app/pull/50). Druhý pokus stranu 23 automaticky neuzavřel.
- Penny čtečka: [#51](https://github.com/Goshief/leaflet-review-app/pull/51), produkční commit 18f1dc4a2fecae48102021445b3982c696c9ece3. 35 WebP + ready.json, 9.14 MiB. Veřejný leták [27.–31.12.](https://setrik.cz/letaky/3a543930-40c8-4c95-afeb-9b461e301b1e) zobrazuje 35 stránek; první obrázek načten. Strana 23 ručně ověřena jako sortimentní reklama s obecnou cenou od 59,90 Kč, bez ceny konkrétního výrobku. Žádné fiktivní položky.
- [Web #265](https://github.com/Goshief/setrik-cz/pull/265) opravuje pevnou adresu PDF Penny. CI [52377371487](https://github.com/Goshief/setrik-cz/actions/runs/52377371487) úspěšné; sloučeno 56f17ec2f40c9fec399afbbd792d39e53517126c. Cloudflare nasazení proběhlo; následný P0 smoke [52379060492](https://github.com/Goshief/setrik-cz/actions/runs/52379060492) selhal na HTTP 403 veřejné produktové SEO URL (nikoliv build). Penny leták živě ověřen, SEO 403 musí být samostatně prověřeno bez oslabování zabezpečení.
- SEO administrace a aliasy: [#260](https://github.com/Goshief/setrik-cz/pull/260), dříve ověřeny ruční zápis a generátor, 26 variant tatarské omáčky. Google skutečná indexace všech produktů, historické a externí varianty nejsou prokázány.
- 28.12.2026: [parser #53](https://github.com/Goshief/leaflet-review-app/pull/53) řeší prokazatelnou chybu smíchání názvů, s regresním testem skutečného PDF. 13 kontrol prošlo lokálně; finální preview READY, sloučeno do main 118ab24934e5160b341553cb7c1ddb7c8dc24c51. Produkční nasazení ještě ověřit. Jeden produkt nezávisle zkontrolován na originálu a schválen stávajícím RPC, kliknutí i detail ověřeny na produkci. Nejde ještě o automatické hromadné schválení. Přesný zdrojový hash b87991e2523435bbf14d4766631d44fca2a6e165ab6b83677c56d65bd65759f0.
- Lidl parser a vzhled neměnit.

## Stav Supabase (aktuální a připravované letáky; platnost do >= 28.12.2026 a od <= 4.1.2027)
| Řetězec | Letáky | Stran zpracováno/celkem | Kandidáti | Schválené | Karanténa |
|---|---:|---:|---:|---:|---:|
| Albert | 4 | 106/162 | 328 | 0 | 204 |
| Billa | 1 | 31/32 | 296 | 0 | 121 |
| Globus | 4 | 0/neznámo | 0 | 0 | 0 |
| Kaufland | 2 | 65/68 | 682 | 0 | 682 |
| Lidl | 1 | 48/48 | 270 | 253 | 0 |
| Penny | 1 | 35/35 | 402 | 1 | 266 |
| Rossmann | 1 | 24/24 | 180 | 5 | 134 |
| Tesco | 0 | — | — | — | — |
| Teta | 2 | 32/33 | 271 | 23 | 58 |

Počty nejsou důkazem přesnosti cen ani klikatelnosti. Tesco nemá v tomto okně dokument. Penny: 135 čeká na ověření, 266 v karanténě, 1 schválená. Ověřená klikací bageta francouzská 125 g, 4,90 Kč, raw offer 2149.

## Nedokončeno
- [ ] Penny: skutečné produktové bloky, ověření originálu, automatické publikování bez duplicit, živá klikatelnost.
- [ ] Stejné testy pro zbývající řetězce; zachovat specializovaný Lidl.
- [ ] Online katalogy, společné párování, SEO knihovna všech variant a historických produktů.
- [ ] Automatický příkaz npm run leaflets:all, plánování, robustní fronta, lokální bezplatná OCR/AI integrace.
- [ ] Košík A/B/C, účtenky, monitoring, regrese a měření přesnosti, produkční ověření.
- [ ] Google Search Console: potvrdit skutečné indexování URL, nikoli jen sitemapu.

## Rozhodnutí
Kanonická dokumentace je v setrik-cz; skutečné parserové změny v leaflet-review-app. Nemazat produkty, neoznačovat kandidáty za publikované, nevymýšlet ceny. Nulové nové placené služby. Po každé etapě aktualizovat tento soubor a NEXT_TASK.md.


## 28.12.2026 – hromadný průchod Penny
- Skutečný PDF audit: 35/35 stran, 34 shodných textových hashů (23 reklama), 218 nalezených bloků se shodou jednotkové ceny; jeden log nešel kompletně načíst. 154 existujících neověřených kandidátů má nyní `extraction_payload.penny_aligned_block_v1` včetně přesných polí a důkazu, bez změny statusu; 96 bez varování a 58 s varováním. Ostatní bloky chybějí v kandidátech nebo mají jinou kotvu. Nepouštět hromadné schválení bez kontroly variant, podmínek a pozice.
- 6 dalších vizuálně ověřených nabídek publikováno RPC: 2150–2155; celkem 7 schválených, bageta 2149 zachována. Žádné mazání dat ani změna Lidl.
- Parser branch `fix/penny-product-block-batch` commit abbd5204746b776d2c396a9cfd9507c1d983ea3c, pouze audit a pomocná funkce, bez integrace do automatického importu; první preview error TypeScript opraven, výsledný build ještě ověřit. Produkce parseru nezměněna.
- DALŠÍ: využij již uložených 154 důkazů, nečti PDF znovu. Rozdělit varianty/podmínky, automaticky ověřovat vizuální pozice a chybějící kotvy, testy a dávkové publikování. Není hotovo.

## 29.12.2026 – ověřené publikování napříč řetězci
- Penny: 35/35 stran, 411 kandidátů, 43 schválených pozic, 42 unikátních nabídek. Nové raw ID 2156–2190; existující nabídky zachovány.
- Kaufland (54stránkové vydání): 54 stran audit dle původního PDF, 33 vizuálně ověřených bloků a shodných hashů stran, 30 publikováno (3 blokované jednotkovým přepočtem). Kliknutí živě ověřeno: https://setrik.cz/letaky/2e14c8ea-82d7-4d88-b0a5-b40fdb046c96?strana=1&polozka=2211
- Billa: 1 skutečná nabídka Hamé Ďábelské tousty 120 g 29,90 Kč, raw 2191; živý detail: https://setrik.cz/letaky/5048672b-91c3-482a-83ee-a8895e498d0f?strana=19&polozka=2191
- Albert: 2 PDF 403, další dvě přečtena (35/46 stran) bez průchodu přísným důkazem. Globus: 4 regionální zdroje, fetch selhal. Kaufland druhé 14str. vydání: 0 ověřených bloků. Rossmann: současných 5 schválených zachováno, nových 0. Budoucí Penny: zdroj PDF 404. Tesco/Teta: žádné aktuální vydání v databázi k 29.12.
- Specializovaný Lidl (253 schválených) beze změny. Supabase migrace printed_offer_future_validity povoluje dosud neplatné nabídky s korektním intervalem; přístup RPC stále postgres/service_role, neplatné a prošlé nabídky blokovány.
- Parser PR #54 sloučen, commit e6e6ff9d9d1cff383d3c08056ec040939ae9b9ec, preview build a testy prošly, chráněná cron cesta 401 bez autorizace. Přidán omezený druhý průchod do existujícího importu a denní ověřovací cron pro Albert/Billa/Kaufland/Penny/Rossmann/Tesco/Teta. Globus: regionální ochrana zůstává. Produkční běh cronů a úplná pokrytí všech stran ještě NEOVĚŘENY.

### Produkční běh 29.12.2026
- Vercel produkční deployment dpl_4jLjiL5KQc25bjHD7oPBLck1g6yr READY, všech sedm nových denních cronů zaregistrováno v dashboardu.
- Ručně spuštěny Albert, Billa, Kaufland, Penny, Rossmann (ověřovací cron) a Globus, Tesco, Teta (stávající sync). Automatická publikace skutečně zvýšila Penny 43→48 a Kaufland 30→32. Celkové aktuální počty pozic: Lidl 253, Penny 48, Kaufland 32, Billa 1, Rossmann 5, Albert a Globus 0; Tesco a Teta bez aktuálního vydání. Označené zkontrolované stránky v DB: Albert 46, Billa 28, Kaufland 57, Penny 33, Rossmann 24 (není totéž co všechny produkty).
- Odlišný způsob práce s chybějící tištěnou jednotkovou cenou testován na izolované větvi fix/verified-price-without-printed-unit (42cb319254e61123e37aabfd79d90ae563dcba9a). Albert a Billa nepřinesly nové ověřené nabídky, zbytek opakovaného auditu zastaven, větev NENASAZENA. Neopakovat tento stejný postup. Další krok je řešit skutečné bloky produktů/vizuální OCR a zákaznická data z oficiálních zdrojů, podmíněné akce a regiony bez ztráty podmínek.

### Penny budoucí vydání 2.–5.1.2027
- Skutečný originál PDF má tiskovou platnost 02.–05.01.2027, ale oficiální název souboru je 02_01_2026.pdf. Ověřen v oficiálním vieweru, 32 stran. PR #55 (1577c0fe4cb55a5e96e963238000cf5c9afd4c12) bezpečně čte oficiální title při 404, PR #56 (22bbf29665fbf85edde6fb6bce673f56cde0db2f) uchovává ověřený přímý PDF při dalším sync a chystá stránky budoucího Penny. Oba produkční deploymenty READY.
- Dokument fba0ee80-ccc7-4800-928d-44e0d211c0e1: 32/32 stran, 447 kandidátů, 14 automaticky schválených, 29 stran označených po druhé kontrole. Odkaz na originál opraven v dokumentu, 14 důkazech a 14 raw nabídkách s auditem, žádné ceny ani názvy změněny. Následující sync přímý zdroj zachoval. Vykreslení WebP spuštěno; vizuální výsledek zatím čeká.

- Budoucí Penny: 32/32 WebP a manifest ready.json v Supabase. Živý web ověřen kliknutím na CHLÉB TOUSTOVÝ CELOZRNNÝ CRIP CROP 500 g, 23,90 Kč, platí od 2.1.2027, tlačítko nákupního seznamu: https://setrik.cz/letaky/fba0ee80-ccc7-4800-928d-44e0d211c0e1?strana=2&polozka=2229. Všechny produkty stále nejsou schválené.
