# Šetřík – povinné ověření před označením právních stránek za finální

Stav 21. 9. 2026. Tento seznam doplňuje `docs/privacy-data-map-erasure-20260921.md`. Právní struktura čl. 13 GDPR: https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32016R0679 ; výklad cookies ÚOOÚ: https://uoou.gov.cz/verejnost/qa-otazky-a-odpovedi/cookies ; práva subjektů: https://uoou.gov.cz/verejnost/zakladni-prirucka-k-ochrane-udaju .

## Neověřené skutečnosti – NEUVÁDĚT JAKO FAKTA

- [x] Identita správce převzata z dřívějšího PR #99: Klára Konečná, IČO 03264181, Bohdalice-Pavlovice 65, 683 41 Bohdalice-Pavlovice, Česká republika. Údaje před konečným vydáním ještě ověřit provozovatelkou proti aktuálním údajům.
- [ ] Funkční e-mail nebo jiný odpovídající kontakt pro práva; reálný test doručení a vnitřní postup. Pověřenec, je-li ustanoven.
- [ ] Účely, kategorie údajů a právní titul pro každý datový tok včetně serverové analytiky a bezpečnostních záznamů; zdokumentovat test oprávněného zájmu, pokud použit.
- [ ] Produkční dodavatelé a právní role: Supabase, Cloudflare, Mapy.com a další aktivní e-mail/map/font/auth/služby dle dashboardů a network trace; DPA, subdodavatelé.
- [ ] Pro každý dodavatelský přenos mimo EHP: stát, základ, záruka a místo, kde lze získat kopii. Evropský region DB samotný nestačí.
- [ ] Samostatné doby uchování / objektivní kritéria, počátek běhu, vykonávaný výmaz a důkaz pro Auth, seznamy, watchlist, košíky, eventy, IP, logy, cloud backup/PITR, cookies i localStorage.
- [ ] Zda je zpracování povinné pro službu a důsledky neposkytnutí u každé kategorie; ověřit profilování a případné rozhodnutí podle čl. 22 GDPR.
- [ ] Pravdivý postup žádosti o výmaz a její výjimky; ruční kanál musí existovat i dokud není self-service implementováno. Samoobslužný výmaz v PR #109 není produkčně aktivní.
- [ ] Produkční cookie/network test: před volbou, po odmítnutí, po přijetí, po odvolání. Rozlišit lokální 30denní cookie od dosud neověřené databázové retence.
- [ ] Podmínky užívání: stejný skutečný provozovatel, kontakt, povaha digitální služby a případná zákonná práva uživatelů; žádné plošné předběžné vyloučení neomezitelné odpovědnosti.
- [ ] Rozhodnutí provozovatele o finální verzi + datum účinnosti, ověření skutečného nasazení a právní kontrola odpovědnou osobou.

## Technicky doložené, nikoli automaticky právně dokončené

- Konfigurace webu: Cloudflare Workers a Supabase, projekt DB v regionu `eu-west-1`.
- Integrace map: serverové `api.mapy.com` pro adresní dotaz/souřadnice/mapové dlaždice, `Referer`.
- Auth, osobní seznamy, watchlist, preferované obchody a serverové eventy podle databázové mapy.
- `SESSION_MEMORY_TTL_SECONDS = 60 * 60 * 24 * 30` – délka cookie dle kódu, **nikoli** retenční doba serverových událostí, auditu či záloh.
- Consent v localStorage: `setrik_privacy_choice_v1`; bez kladné volby se volitelná klientská analytika nepovoluje.

Zásada: žádný vymyšlený provozovatel, kontaktní adresa, 30denní retence pro celou databázi, „žádný přenos mimo EU“ ani tvrzení „smazáním účtu se vše ihned vymaže“.
