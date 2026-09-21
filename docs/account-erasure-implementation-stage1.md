# Bezpečný výmaz účtu – implementační fáze 1 (2026-09-21)

**Stav: NOT LIVE; nedokončený proces.** Tato větev neobsahuje funkční veřejné tlačítko pro výmaz ani žádný POST/DELETE handler. `GET /api/account/erasure/readiness` je autentizovaný, read-only a vrací `ready: false` kvůli výjimkám. `runDirectAccountErasure` není připojen k produkčnímu API ani k Supabase klientovi a během testů používá pouze falešný executor.

## Implementováno

- Typovaný, pevný seznam přímých uživatelských vazeb bez důvěry v user-supplied table/session IDs.
- Pořadí watchlist alert/dedup/item pro známé FK NO ACTION.
- Oddělené `viewer_key = user:<uuid>` od anonymních session ID.
- Explicitní nedořešené výjimky a automatický negativní výsledek `isFullErasureReady()`.
- Authenticated GET readiness vrací pouze počet mapovaných tabulek a blokátory, nikoliv uživatelský obsah.
- Testy na scoping A/B, chybné ID, fail stop a prevenci tvrzení „úplný výmaz“.

## Brány před zapnutím výmazu (jiný PR)

1. Ověřit aktuální schéma a RLS/FK závislosti v izolované databázi. Vytvořit transakční serverovou mazací operaci a negativní test cizích dat.
2. Prokázat guest/session -> account provenance; bez ní nikdy nemazat cizí anonymní košík.
3. Uzavřít retenční výjimky (IP, audit, JSON payload, logy, zálohy) s provozovatelem; zveřejnit přesný proces místo nepravdivého slibu absolutního výmazu.
4. Reautentizace před kritickým úkonem, CSRF/origin checks, idempotence a ochrana proti souběžnému požadavku.
5. Neprivilegovaný browser nikdy nedostane service-role klíč. Všechny destruktivní úkony pouze serverem po validaci Supabase `getUser()` a reauth.
6. Supabase Storage own-objects precheck, Auth delete, revokace relací, odstranění lokálních dat, ověření neexistence A i zachování B.
7. Ověřený restore/backup runbook a retence dodavatelů. Neprovádět žádný produkční test na reálných uživatelích.
8. Připravit manuální fallback pro hostované logy nebo partial fail, včetně bezpečného informování uživatele.

Původní mapa: `docs/privacy-data-map-erasure-20260921.md`. Tato fáze se nesmí prezentovat jako hotové splnění informační povinnosti nebo zaručený výmaz.

## Read-only ověření vlastnictví anonymních dat (2026-09-21)

- V `public.cart_snapshots` existuje CHECK `owner_type IN ('guest', 'user')` a UNIQUE index na dvojici `(owner_type, owner_id)`. Proto **nestačí** mazat `owner_id = <uuid>` bez dodatečného `owner_type = 'user'`. Původní samostatný krok pro `cart_snapshots` byl z manifestu odstraněn, dokud executor nebude podporovat kombinovaný predikát.
- `store_affinity_merge_audit` obsahuje `user_id`, `anonymous_session_id` a JSON `provenance`. Je to možné vodítko pro analýzu, **nikoli důkaz výlučného vlastnictví všech historických záznamů relace**. Neexistuje zde UNIQUE na dvojici ani přímá FK na `auth.users`. Guest tabulky zůstávají mimo destruktivní manifest.
- `homepage_explanation_traces.viewer_key` bylo ve schématu potvrzeno, chybělo v první verzi manifestu; přidáno jako přesná shoda `user:<uuid>`.
- Nebyly čteny osobní řádky, ani se neměnila DB; jde o schema-only/aggregate audit.
