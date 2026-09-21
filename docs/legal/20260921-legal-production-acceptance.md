# Šetřík — přejímací protokol právní a technické ochrany (21. 9. 2026)

Tento dokument sjednocuje dřívější návrh PR #99, ochranu soukromí v #103, mapu dat #104 a zabezpečení katalogu #105. Zápis do PR **není** důkaz nasazení nebo právní úplnosti.

## Implementace v tomto PR
- [x] Úplná identita správce a e-mail v návrhu /podminky i pracovní /soukromi.
- [x] Nezávislost na obchodních řetězcích, omezení cenových tvrzení a metodika v textu podmínek.
- [x] Patička s upozorněním a výchozími odkazy na podmínky a soukromí; zvláštní patička nákupního seznamu vyžaduje samostatnou kontrolu.
- [x] Detail nabídky upozorňuje na orientační cenu; „Ušetříte“ na detailu změněno na „Orientační rozdíl“.
- [x] Stránka Zrnka neslibuje konkrétní nedostupné Premium odměny.
- [x] Kontaktní cesta pro oznámení chyb, porušení práv i žádost o výmaz.

## Překážky finálního zveřejnění a produkčního přijetí
- [ ] Potvrdit, že všechny ostatní stránky, CTA a CMS texty neslibují dostupnost Premium ani konkrétní odměny Zrnek.
- [ ] Technicky sjednotit všechny výpočty úspory a ceny s doloženou jednotkou, gramáží, podmínkou klubové ceny, zdrojem a časem aktualizace. Neprezentovat fallback jako živá data.
- [ ] U konkrétních nabídek doplnit snadno dostupné hlášení chyby a evidenci zdrojů, oprav, času získání a práv ke zveřejněnému obsahu.
- [ ] Ověřit skutečný model Esterky a tomu přizpůsobit označení na všech místech webu. AI a alergeny neoznačovat nepravdivě.
- [ ] Dokončit a otestovat ochranu katalogu z PR #105, potom obnovit dostupnost /akce a seznamů přes bezpečnou serverovou cestu. Nevracet veřejný přístup offers_visible ani get_active_leaflet_offers().
- [ ] Prověřit Supabase kvótu 402, registraci, Cloudflare Worker a živý detail nabídky.
- [ ] Dokončit mapu dat #104 a implementovat otestovaný výmaz uživatelských záznamů, relací, storage a proces pro zálohy. Do té doby přijímat žádosti e-mailem a neprezentovat samoobslužný výmaz jako hotový.
- [ ] Ověřit smluvní dodavatele Cloudflare, Supabase, Mapy.com a případné další aktivní služby, retenční lhůty, předávání mimo EHP, cookies a server-side analytiku.
- [ ] Před vydáním jako finální dokument provést českou právní kontrolu, doložit soulad registrace a podmínek a schválit datum účinnosti.
- [ ] Zkontrolovat zobrazení /podminky a /soukromi, patičky včetně nákupního seznamu, Network panel bez volitelné analytiky před souhlasem, autentizaci, živé nabídky a bezpečnostní smoke v produkci.

## Bezpečnost nasazení
Do main automaticky nezasahovat bez úspěšných CI a produkčních testů. Dokument /soukromi zůstává pracovní do ověření povinných údajů; právní podmínky v tomto PR jsou návrh ke schválení, nikoli samy o sobě prokazatelná ochrana ve všech případech.
