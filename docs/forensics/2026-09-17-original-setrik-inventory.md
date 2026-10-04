# Forenzní inventura původní databáze Setrik

Datum čtení: 2026-09-17 (projekt po nouzovém zastavení provozu, bez obnovení aplikace).

Tento dokument je **metadata + agregáty**. Neobsahuje hesla, service-role klíče, dump řádků event tabulek ani nákupní seznamy uživatelů.

## Cíl a limity kopie

Původní projekt: **Setrik** (`qeemacnpokbklmmyidet`), region `eu-west-1`, Postgres 17.6, stav `ACTIVE_HEALTHY`, velikost DB **243 MB**.

Kompletní fyzická 1:1 kopie (`pg_dump` včetně WAL/storage objektů) **nejde** z MCP udělat: chybí databázové heslo z Dashboardu a `create_branch` data z produkce nekopíruje. Nový placený projekt se bez potvrzení ceny nevytváří.

Offline archiv ke stažení (není v Gitu):

- `setrik_original_db_offline_copy_2026-09-17.tar.gz` (~7.1 MiB, SHA-256 `71d3e9dc8c9290ee54b749a127384b8bea59d0c0b7529cfea7272206d00e6047`)
- JSON snapshot 99 public tabulek + schéma; rozbalené ~89 MiB
- kompaktní eventy: `promo_badge_events` 219087, `business_audit_events` 40889, `editorial_runtime_events` 21249
- katalog `offers_raw` 530, `leaflet_item_candidates` 9046, `store_branches` 2654
- seznam storage objektů (jméno/velikost), ne PDF/obrázky

Co do Gitu **nesmí** (a není): `*.dump`, `*.tar.gz` dump, storage PDF, event payloady, `.env*`, nákupní seznamy.

Lokální pracovní kopie je gitignored `.tmp-setrik-original-db-copy/`. Archiv je ke stažení z artifactů tohoto běhu a později ho lze nahrát na Drive/S3. `pg_restore` to nenačte.

Oficiální 1:1 dump z Dashboardu (Settings → Database → connection string, session mode):

```bash
pg_dump --format=custom --no-owner --no-acl \
  "postgresql://postgres.qeemacnpokbklmmyidet:[DATABASE_PASSWORD]@aws-0-eu-west-1.pooler.supabase.com:5432/postgres" \
  -f setrik-original-2026-09-17.dump
```

Storage zvlášť: bucket `leaflet-intake` (~1.21 GiB, 802 objektů) a `product-types` (~195 MiB, 120 objektů).

Aplikační provoz na tento projekt **zůstává zastavený**. Tento audit provoz nezapíná.

## Proč tam bylo tolik chyb

Krátce: homepage četla **testovací seed** jako živý katalog, letáková pipeline téměř nic neschválila, a každý request zapisoval append-only telemetrii, která sežrala disk IO.

### 1. Veřejný katalog je test, ne letáky

`offers_raw` má 530 řádků:

| store_id | source_type | n | v okně platnosti | s leaflet_id |
| --- | --- | ---: | ---: | ---: |
| kaufland | test | 118 | 117 | 0 |
| albert | test | 118 | 117 | 0 |
| lidl | test | 118 | 117 | 0 |
| penny | test | 117 | 116 | 0 |
| tesco | test | 17 | 17 | 0 |
| globus | test | 16 | 16 | 0 |
| e2e-bod36-store-… | test | 12 | 12 | 0 |
| billa | leaflet | 12 | **0** | 12 |
| billa | test | 1 | 1 | 0 |
| test_store | unknown | 1 | 1 | 0 |

View `public.offers_visible` (SECURITY DEFINER) **nefiltruje** `source_type = 'test'`. Filtruje jen `valid_to`, moderation status a poznámky s `setrik_internal_test` / `e2e-dashboard-integrity`.

Živý výsledek 2026-09-17:

- `offers_visible`: **514** řádků, z toho **513 test** a **0 leaflet**
- jediných 12 reálných letákových nabídek (Billa 19.–25. 8. 2026) už je po `valid_to`

To je hlavní produktová chyba: setrik.cz ukazoval seed z května s `valid_to` až 2026-10-10, ne aktuální letáky.

### 2. Letáková pipeline je zaseklá

43 dokumentů, všechny mají soubor ve storage. Schválených kandidátů je **12** (jeden expirovaný Billa leták). Zbytek visí v `processing` / `ready_for_review` / `completed` bez kandidátů.

Kandidáti (`leaflet_item_candidates`, ~9046 řádků):

| retailer | unreviewed | quarantine | approved |
| --- | ---: | ---: | ---: |
| penny | 1559 | 4082 | 0 |
| billa | 1040 | 745 | 12 |
| lidl | 819 | 501 | 0 |
| kaufland | 110 | 175 | 0 |
| rossmann | 1 | 2 | 0 |

Penny JSON importy mají **1000 kandidátů** na dokument (`26_08_2026_jb`, `02_09_2026_skola`) — safety guard většinu poslal do karantény. Část Kaufland/Lidl/Penny souborů je `.json` ve stavu `processing` s `candidate_count = 0` (parser nedoběhl).

PDF intake (`leaflet_pdf_intake`, 105 řádků): **79 `download_failed`**, 25 `pages_ready`, 1 `downloaded`. Nejvíc failů: Lidl 23, Globus 19, Kaufland 13, Albert 13.

`pg_cron.job` je **prázdný** — žádný plánovaný retry stahování.

### 3. IO žraly event tabulky, ne katalog

243 MB Postgresu drží hlavně append-only logy:

| relace | odhad řádků | total size | dominantní event |
| --- | ---: | ---: | --- |
| `business_audit_events` | 39 820 | 98 MB | `export.generation` 40 250 |
| `promo_badge_events` | 191 955 | 70 MB | `badge_generated` 206 950 |
| `editorial_runtime_events` | 21 249 | 20 MB | `impression` 21 158 |
| `leaflet_item_candidates` | 8 724 | 12 MB | — |
| `offers_raw` | 530 | **4 MB** | — |

~207k `badge_generated` na ~530 nabídek ≈ 390 zápisů na nabídku. Homepage SSR/client volal tlusté `offers_visible` (~80 sloupců, CROSS JOIN policy CTE) a při tom psal badge + export + impression. To je přesně ten EBS IO, o kterém psal Supabase support (Gabriel, SU-450642).

Katalog sám o sobě je malý. Disk vyčerpaly logy a 1.4 GB storage (`leaflet-intake` 1.21 GiB + `product-types` 195 MiB).

### 4. View a funkce, které produkci drží u starého projektu

- `offers_visible` je SECURITY DEFINER (advisor ERROR). Obchází RLS čtenáře.
- Lokální rebuild v `sql/20260916_shared_runtime_rebuild.sql` je `security_invoker = true` a jiný tvar — **repo SQL není 1:1 s produkcí**.
- `apply_product_type_image_to_offer` a `sync_product_type_images` hardcodují
  `https://qeemacnpokbklmmyidet.supabase.co/storage/v1/object/public/product-types/`.
- 283 / 530 `offers_raw` má `image_url` na tento starý host; 24 řádků je bez obrázku.

Po přesunu na Setrik Clean by obrázky dál mířily sem, dokud se funkce a URL nepřepíšou.

### 5. RLS a oprávnění

49 tabulek ve `public` má RLS vypnuté (advisor ERROR), včetně watchlistu, cart snapshotů, confidence queue, feed eventů. Kdo má anon/authenticated grant, čte nebo píše vše.

29 tabulek má RLS zapnuté, ale **žádnou policy** (leaflet tabulky, `promo_badge_events`, `carts`, `admin_audit_log`, …). Pro PostgREST to znamená „nikdo kromě service_role / owner“ — admin UI přes anon selže, pokud nepoužívá service role.

`basket_recommendation_events`: RLS zapnuté, policy **ALL** pro `anon` i `authenticated`.

`offers_raw`: anon SELECT (public read). `promo_badge_events`: authenticated INSERT+SELECT. To vysvětluje, proč se telemetrie mohla plnit z klienta.

### 6. Matching a „chyby v datech“

`product_match_decisions` (530): 505 `accepted` / `existing_store_product`, 22 `no_match`, 3 `review`. Matcher tedy seed namatchoval sám na sebe. 12 letákových Billa nabídek store_product nemá.

To není „špatný matcher na živých letácích“ — na živých letácích skoro nic neschváleného do `offers_raw` nedošlo.

## Schéma (stav 2026-09-17)

- ~99 public tabulek, 12 views, 50 funkcí
- 90 timestampovaných migrací v `supabase_migrations`, poslední `20260905172003 fix_current_leaflet_hash_dedupe`
- Repo `sql/` a remote historie **nejsou zaměnitelné** (viz `docs/database-schema-reproducibility.md`)
- Extension: `pg_cron` 1.6.4, `pg_net` 0.20.0, `http` 1.6, `pg_stat_statements` 1.11, `pgcrypto`, `uuid-ossp`, vault
- Cron joby: žádné
- Storage buckety: `leaflet-intake` (private, 250 MiB limit, PDF/JSON/obrázky), `product-types` (public, bez MIME/size limitu)

Edge functions (ACTIVE): `fetch-kaufland-now`, `import-cz-store-branches-osm`, `inspect-cenito-store-source`; `purge-leaflet-intake` a `leaflet-test-signed-url` jsou od traffic-stop no-op 410.

Views: `offers_visible`, `offers_active`, `homepage_products_frontend`, `active_products_frontend`, `admin_review_queue`, `leaflet_document_history_v`, duplicitní reporty, `shopping_list_items`, `user_watchlist`. Některé „frontend“ views čtou `offers_raw` přímo, znovu bez filtru `source_type`.

## Co z toho plyne pro čistý projekt

1. Do `offers_visible` / homepage **nesmí** jít `source_type = 'test'` (a e2e store id).
2. Letákové nabídky do katalogu jen po schválení kandidáta + platném `valid_from`/`valid_to`.
3. Badge / export / impression nesmí být append-only na každý SSR bez retence a bez vypínače.
4. Image URL nesmí hardcodovat `qeemacnpokbklmmyidet`.
5. RLS: buď policy, nebo tabulka mimo PostgREST; 49 tabulek bez RLS se nesmí kopírovat 1:1 jako „baseline“.
6. Fyzický `pg_dump` z Dashboardu udělat teď, dokud je projekt `ACTIVE_HEALTHY` — pauza/resume znovu žere EBS.

Provoz na původní projekt se tímto dokumentem **neobnovuje**.
