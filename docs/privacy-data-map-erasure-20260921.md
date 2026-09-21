# Šetřík – mapa osobních údajů a návrh výmazu (pracovní audit)

Datum kontroly: 2026-09-21. Zdroje: read-only dotazy na produkční schéma Supabase projektu Šetřík (eu-west-1), zdrojový kód `main` k tomuto datu a `wrangler.jsonc`. **Bez čtení konkrétních osobních záznamů a bez jakéhokoliv výmazu nebo DDL.** Toto je technický inventář, nikoli hotové GDPR zásady nebo právní stanovisko.

## 1. Mapa identifikátorů a dat

| Oblast | Fyzická data / identifikátor | Co se stane při smazání `auth.users` | Požadovaný krok |
| --- | --- | --- | --- |
| Přihlášení | Supabase Auth: e-mail, identita, session, auth metadata | Interní vazby Auth typicky CASCADE; dříve vydané JWT mohou fungovat do vypršení | Ověřit relaci, předejít reautorizaci, zavolat výmaz jen serverovým klíčem a ověřit výsledek |
| Synchronizovaný seznam | `public.user_shopping_list.user_id uuid` | Ověřené FK ON DELETE CASCADE | Integrační test |
| Historie pravidel seznamu | `public.user_shopping_match_policy_audit.user_id uuid` | Ověřené FK ON DELETE CASCADE | Integrační test; auditovat retenční výjimky |
| Oblíbené a watchlist | `user_watchlist.user_id text`, `watchlist_items.user_id text`, `watchlist_user_preferences.user_id text`, `watchlist_dedup_keys.user_id text`, `watchlist_alert_events.user_id text`, `watchlist_alert_deliveries.user_id text` | Žádné ověřené přímé FK na Auth | Ověřit formát user ID (UUID vs guest namespace); mazat navázané notifikace/dedup; zvlášť vyhodnotit FK pořadí |
| Uživatelské obchody | `user_store_affinity.user_id uuid`, `store_preference_overrides.user_id uuid`, `store_signal_events.user_id uuid`, `store_affinity_merge_audit.user_id uuid` | Bez ověřeného Auth CASCADE | Výmaz nebo schválená anonymizace dle účelu; odstranit také `viewer_key = user:<uuid>` |
| Košík a plán | `cart_snapshots.owner_id text`, `carts.session_id text`, `shopping_list_items.session_id text`, `shopping_plans.cart_id`, `cart_items.cart_id` | Žádné ověřené přímé FK na Auth | Poctivě propojit účet se snapshotem a anonymní relací; neodvozovat vlastnictví z cizího řetězce |
| Analytika návštěv | `feed_impression_events.viewer_key/session_id`, `feed_conversion_events.viewer_key/session_id`, `editorial_runtime_events.viewer_key/payload`, `basket_recommendation_events.session_id` | Bez Auth CASCADE | Vyhodnotit údajové vazby, samostatné retenční okno a rozsah výmazu |
| Administrátorské audity | `admin_audit_log.user_id/source_ip/user_agent/error_message/details`; `content_entry_audit`, `entity_workflow_audit`, `entity_asset_assignment_audit`, `product_editorial_audit`: `actor_user_id/actor_email` | Bez ověřeného automatického výmazu | Rozhodnout, kdy audit musí zůstat, omezit PII a stanovit lhůtu |
| Lokální údaje | `setrik_shopping_list_v1`, `setrik_watchlist_v1`, `setrik_privacy_choice_v1`; auth cookies; `setrik_home_viewer`, `cart_session` | Serverový výmaz lokální data sám neodstraní | Vyčistit při úspěšném výmazu ve všech relevantních uložištích a informovat o jiných zařízeních |
| Supabase Storage | V době auditu bucket `product-types`: 120 objektů, u 0 nastaveno `owner_id` | Aktuální stav nevykazuje přiřazené vlastníky, nevylučuje vlastníky v jiné době | Před každým výmazem ověřit vlastnictví a související soubory; Auth user vlastněné objekty mohou výmaz zablokovat |
| Zálohy a externí logy | Supabase backup/PITR; Cloudflare Workers observability/access logs; logy dodavatelů | Není řízeno smazáním Auth | Získat skutečné retenční doby, obnovovací runbook a výjimky |

**Pozor:** `viewer_key`, `session_id` a `owner_id` jsou různé jmenné prostory. Při výmazu není bezpečné prostě smazat všechny záznamy odpovídající libovolně dodanému session ID; systém musí nejprve prokázat vazbu relace na přihlášený účet.

### Ověřené FK ze živého schématu

- `user_shopping_list.user_id -> auth.users`: CASCADE.
- `user_shopping_match_policy_audit.user_id -> auth.users`: CASCADE.
- `cart_items.cart_id -> carts`, `shopping_plans.cart_id -> carts`: CASCADE.
- `cart_snapshot_events.snapshot_id -> cart_snapshots`, `cart_snapshot_lines.snapshot_id -> cart_snapshots`: CASCADE.
- `watchlist_alert_events.watchlist_item_id -> watchlist_items`, `watchlist_dedup_keys.watchlist_item_id -> watchlist_items`: CASCADE; `watchlist_alert_events.dedup_key -> watchlist_dedup_keys` je NO ACTION, takže pořadí odstranění se musí otestovat.

## 2. Návrh bezpečného výmazu – implementační kontrakt (zatím NEIMPLEMENTOVÁNO)

1. Uživatelská volba „Zrušit účet“ musí vyžadovat čerstvé ověření identity. Samotné UUID v požadavku nestačí.
2. Server ověří aktuální identitu ze Supabase Auth; vynutí idempotenci a audit stavu žádosti bez ukládání citlivých payloadů.
3. Inventář musí být uzavřen podle **aktuálního** schématu včetně nově přidaných tabulek a sdílených domácností; jinak fail closed a postup řešit manuálně.
4. Vázané relace a `viewer_key` lze odstranit jen když je prokázáno jejich vlastnictví. Guest data bez důkazu vazby se nezařadí jako automatický výmaz cizího záznamu.
5. Vymazat příslušné závislé tabulky v transakci / s ověřením idempotence; kontrolovat počty a selhání. Připravit plán při částečném selhání externího Auth a Storage. Nikdy nevracet „hotovo“ po pouhém přijetí požadavku.
6. Smazat Auth uživatele serverovou privilegovanou operací, nikoliv service key v browseru; ošetřit stále platné JWT a opakovaný požadavek.
7. Oddělit nezbytné zákonné/auditní výjimky, jejich právní základ, omezení přístupu a konečný termín anonymizace/výmazu. Výjimky nelze stanovit jen technicky.
8. Smazat lokální stav v prohlížeči na úspěšné cestě; pro další zařízení dořešit synchronizaci. V přehledu žádosti vysvětlit zálohy a skutečnou dobu jejich přirozeného přepsání.
9. Testovat dvě oddělené identity A a B, guest relaci a sdílený snapshot: vše A pryč, B nedotčeno, chybové scénáře fail closed; testovat obnovu ze zálohy.
10. Nasazovat nejdříve na izolovaném testovacím účtu a databázi; nikdy nezavádět `DELETE FROM ...` do produkce bez těchto kontrol.

Supabase reference: https://supabase.com/docs/guides/auth/managing-user-data a https://supabase.com/docs/reference/javascript/auth-admin-deleteuser

## 3. Inventář dodavatelů a předávání

| Služba | Technický důkaz v projektu | Typ zpracování / posouzení | Stav obchodních a právních skutečností |
| --- | --- | --- | --- |
| Supabase | živý projekt Šetřík v `eu-west-1`, `@supabase/supabase-js`, `@supabase/ssr` | Auth, Postgres a Storage | DPA, subdodavatelé, backup a log retention, mezinárodní přístup a mechanismy přenosu **NEOVĚŘENY** |
| Cloudflare | `wrangler.jsonc`: Worker route `setrik.cz/*`, Workers Images/assets/observability, produkční deploy workflow | síťový provoz a provozní záznamy; případná cache | DPA, konkrétní zapnuté logování, TTL a globální subdodavatelé **NEOVĚŘENY** |
| Mapy.com | `src/app/api/location/suggest/route.ts`, `.../tiles/[z]/[x]/[y]/route.ts`, `.../branches/route.ts` | předávání adresního dotazu / mapových souřadnic API; server posílá referer | přesná entita, smlouva, retence a případné přenosy **NEOVĚŘENY** |
| Prohlížeč / lokální úložiště | konkrétní `setrik_*` klíče v kódu | seznamy, watchlist, preference soukromí | nutné sestavit přesný registr cookies a expirací |
| Další poskytovatelé | nutno porovnat skutečný produkční Network trace, Cloudflare bindings, mail/auth konfiguraci a externí zdroje | například e-mailová infrastruktura, CDN fontů, odkazy, mapové zdroje | nezaměňovat „nenalezeno v package.json“ s důkazem neexistence |

**Umístění hlavního Supabase projektu v EU není důkazem, že nedochází k přenosu mimo EHP.**

## 4. Registr retenčních lhůt – provozovatel musí vyplnit a doložit

Žádnou neověřenou dobu **nepublikovat jako fakt**. Pro každou položku zapsat: `kategorie -> účel -> právní základ -> počátek běhu lhůty -> přesná lhůta/kritérium -> způsob výmazu -> záloha/log TTL -> konfigurace/smluvní doklad -> schválil -> datum ověření`.

| Kategorie | Co víme | Co chybí |
| --- | --- | --- |
| Účet a relace | Supabase Auth | doba po zrušení účtu, JWT/session TTL, logy autentizace |
| Seznamy, watchlist, obchody, košíky | tabulky a ID typy výše | schválené lhůty + skutečný purge včetně guest relací |
| Analytické události a IP | vlastní event tabulky, `admin_audit_log.source_ip` | retenční okna, anonymizace payload, přístup |
| Cookies a localStorage | u `setrik_home_viewer`/sessionMemory je v kódu maxAge 30 dní, což není důkaz reálného výmazu serverových eventů; jiné položky bez centrálního TTL | úplné měření Set-Cookie, localStorage a data flow |
| Externí služby | Supabase, Cloudflare, Mapy.com | nastavení dashboardů a jejich DPA/SLA/log retention |
| Zálohy | neověřeno | politika PITR/snapshot/retence a restore proces |

## 5. Blokátory vydání úplné stránky `/soukromi`

- [ ] Identifikace správce + funkční kontaktní kanál pro žádosti o práva.
- [ ] Potvrzení kompletního inventáře zpracovatelů podle aktivních produkčních účtů.
- [ ] Smluvní role, DPA, subdodavatelé, případné přenosy mimo EHP a záruky.
- [ ] Retence pro každou kategorii, včetně Supabase, Cloudflare, Mapy.com, záloh a logů.
- [ ] Výmaz účtu implementován a integračně otestován; výjimky právně posouzeny.
- [ ] Network test před/po odmítnutí/přijetí a odvolání souhlasu; mapové a další third-party technologie zkontrolovány.
- [ ] Nezávislá kontrola konkrétních tvrzení na `/soukromi`.

Tento audit nemění schéma, přístupová práva, žádná data, marketing ani produkční právní stránku.
