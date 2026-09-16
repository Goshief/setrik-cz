# Lidl CZ pilot — body A–C (audit, parser flow, adapter)

Stav k 16. 9. 2026. **Leaflet-review-app se v tomto kroku nepřepisuje.**
Repo: https://github.com/Goshief/leaflet-review-app (public, `main` @ `039cd76`).
Deploy: https://leaflet-review-app.vercel.app. Lokálně port **3001**.

Pilot: **jen Lidl CZ**, sortiment **potraviny + nealkoholické nápoje + drogerie/domácnost**.
Parser nesmí řešit canonical product identity. EAN/GTIN není povinný.

---

## LETAK INPUT

| Vrstva | Soubor / route | Co dělá |
|---|---|---|
| UI nahrání | `app/upload/page.tsx` → `components/leaflet/upload-form-storage.tsx` | PDF/JPG/PNG/WebP. Krok 1 soubor, krok 2 retailer (`lidl`), krok 3 metoda. |
| Starší UI (nepoužité na `/upload`) | `components/leaflet/upload-form.tsx` | Layout/OCR/Vision/Excel. |
| Příprava uploadu | `POST /api/intake` (`app/api/intake/route.ts`) | Operator auth. Vytvoří signed upload URL do bucketu `leaflet-intake`. Path: `{retailer}/{filename}`. Max 100 MB. |
| Samotný bytes | Browser `supabase.storage.uploadToSignedUrl` | **PDF nejde přes Vercel body** — jde přímo do Storage. |
| Automatický Lidl leták | Cron `GET /api/cron/fetch-lidl-leaflet` (`vercel.json` 17:07 UTC) | `lib/leaflet-monitor/retailers.ts` zdroj `https://www.lidl.cz/c/akcni-letak/s10008644`. Viewer URL `lidl.cz/l/cs/letak/.../view/flyer`. |
| PDF archiv | `lib/leaflet-monitor/pdf-intake.ts` `ingestOriginalPdf` | SHA-256 souboru. Tabulka `leaflet_pdf_intake`. Storage `leaflets/{store}/{year}/{batch}/original.pdf`. Duplikát = stejný sha256. |
| Render stránek (vision větev) | `lib/leaflet-monitor/pdf-pages.ts` | PNG stránek do Storage + `leaflet_pdf_pages`. |

Přijímané typy: `application/pdf`, `image/jpeg|png|webp|gif`.
Výchozí „AI kontrola“ na `/upload` bere **jen celé PDF**.

---

## PARSER

Dnes běží **tři extrakční větve**. Ostrý Lidl leták používá větev 1.

### 1) Ostrý provoz: PDF text layout (bez vision)

| Položka | Hodnota |
|---|---|
| UI / cron vstup | `/api/leaflet-ai/process` **nebo** cron connector `recoverSchwarzPdf` |
| Funkce | `processLeafletPdf` v `lib/leaflet-review/processor.ts` |
| Extraktor | `extractLeafletCandidates` v `lib/leaflet-review/extractor.ts` (`leaflet-layout-v28`) |
| Model label | `local-pdf-text-layout-v3` |
| Vstup | PDF bytes ze Storage, `pdfjs-dist` `getTextContent()` → slova s bbox |
| Klíče API | **žádné** (OpenAI/Gemini se nevolají) |
| Schválení | `POST /api/leaflet-review` action `approve` |

Tok:

```
PDF v leaflet-intake
  → processLeafletPdf
  → pdfjs text layer
  → extractLeafletCandidates (kotva ceny → blok → název/balení/Lidl Plus)
  → leaflet_documents + leaflet_page_processing + leaflet_item_candidates
  → operátor schválí
  → mapOffersForImportRun
  → offers_raw
```

### 2) Vision 21polový kontrakt (starší / automatický page parser)

| Položka | Hodnota |
|---|---|
| Route | `POST /api/parse-lidl-page`, `lib/leaflet/extract-page-vision.ts` |
| Kontrakt | `lib/lidl-parser/lidl-page-offer.ts` = `LeafletProduct` (přesně 21 polí) |
| Prompt | `lib/lidl-parser/SYSTEM_PROMPT_LIDL_CZ_STRICT.md` |
| Provider | Gemini default, fallback OpenAI. Bez klíče → 8 mock řádků. |
| Crop | `cropEnlargedProductPng` v `lib/leaflet/product-bbox.ts` (jen v RAM pro 2. a 3. pass) |
| DB | `leaflet_parser_runs` + `offers_staging` přes `runAutomaticPageParse` |

### 3) OCR Tesseract

| Položka | Hodnota |
|---|---|
| Route | `POST /api/extract` |
| Funkce | `extractWordsFromLeafletImageBuffer` + `runOcrPipeline` |
| Výstup | stejný 21polový tvar + `ocr_crop_bbox` (`lib/ocr/to-lidl-offer.ts`) |
| Crop | bbox v JSON, **ne** soubor v Storage |

### Důležité: UI „AI kontrola“ ≠ vision

`UploadFormStorage` volá `/api/leaflet-ai/process` a čeká `verified_offers`, `page`, `page_count`.
Process route ale volá `processLeafletPdf` a vrací `{ leaflet, candidates, validity }`.
Approve čte `{pdf}.ai-state.json` ve Storage, který layout procesor **nezapisuje**.

**Nahrávací formulář „AI strana po straně“ proto dnes není end-to-end funkční.**
Funkční cesta je: Storage PDF → `processLeafletPdf` → review v monitor panelu → `/api/leaflet-review` approve.

---

## PARSER OUTPUT

Parser **nevrací** canonical product id. EAN není v kontraktu.

### A) Ostrý layout kandidát (`ExtractedCandidate`)

Příklad odvozený ze skutečného tvaru `extractor.ts` (Máslo 250 g / 19,90):

```json
{
  "candidate_key": "p1-v28-3-412-880",
  "page_no": 1,
  "source_bbox": { "x": 38.2, "y": 640.1, "width": 210.4, "height": 180.8 },
  "source_text": "MILKPOL | Máslo | 250 g | 19,90 | 1 kg = 79,60 Kč",
  "product_name": "Máslo",
  "brand": null,
  "variant": null,
  "pack_qty": 1,
  "pack_unit": "g",
  "pack_unit_qty": 250,
  "pack_text": "250 g",
  "price_sale": 19.9,
  "price_standard": null,
  "price_loyalty": null,
  "price_without_loyalty": null,
  "price_per_unit": 79.6,
  "price_per_unit_unit": "1 kg",
  "leaflet_valid_from": "2026-09-17",
  "leaflet_valid_to": "2026-09-20",
  "item_valid_from": null,
  "item_valid_to": null,
  "loyalty_required": null,
  "promo_label": null,
  "promo_condition": null,
  "minimum_quantity": null,
  "extractor_version": "leaflet-layout-v28",
  "confidence": 0.64,
  "status": "unreviewed",
  "review_reason": "Produktový blok … Automatické schválení je zakázané."
}
```

`brand` layout extraktor **nesází** (nechává `null`, aliasy jen když existuje `brand_aliases`).
`category` v tomto tvaru **není**. Canonical id **není**. GTIN **není**.

### B) Striktní 21polový JSON (vision / OCR / commit)

Přesný kontrakt `LidlPageOffer` / `LeafletProduct`. Gold fixture je Billa, stejný tvar pro Lidl:

```json
{
  "store_id": "lidl",
  "source_type": "leaflet",
  "page_no": 1,
  "valid_from": "2026-09-17",
  "valid_to": "2026-09-20",
  "valid_from_text": "od 17. 9.",
  "valid_to_text": "do 20. 9. 2026",
  "extracted_name": "Máslo",
  "price_total": 19.9,
  "currency": "CZK",
  "pack_qty": 1,
  "pack_unit": "g",
  "pack_unit_qty": 250,
  "price_standard": null,
  "typical_price_per_unit": 79.6,
  "price_with_loyalty_card": null,
  "has_loyalty_card_price": false,
  "notes": null,
  "brand": null,
  "category": null,
  "raw_text_block": "Máslo 250 g 19,90"
}
```

Žádné extra pole (žádné `ean`, `gtin`, `product_id`, `bbox`). Bbox u vision je jen interní v `ai_checks`, ne v 21 polích.

### C) Lidl web (živý 16. 9. 2026) — `MILKPOL Máslo`

URL: https://www.lidl.cz/p/milkpol-maslo/p10044513

JSON-LD (stabilní, ale chudý):

```json
{
  "@type": "Product",
  "sku": "10044513",
  "name": "MILKPOL Máslo",
  "image": ["https://imgproxy-retcat.assets.schwarz/...png"],
  "url": "https://www.lidl.cz/p/milkpol-maslo/p10044513",
  "brand": { "@type": "Brand" },
  "offers": [{
    "@type": "Offer",
    "price": 19.9,
    "priceCurrency": "CZK",
    "availability": "OutOfStock"
  }]
}
```

SSR / Nuxt payload stejné stránky a kategorie `/c/potraviny-a-napoje/s10068374` je bohatší a je **preferovaný vstup** pro web collector:

```json
{
  "productId": 10044513,
  "canonicalUrl": "/p/milkpol-maslo/p10044513",
  "keyfacts": {
    "analyticsCategory": "Food",
    "fullTitle": "MILKPOL Máslo",
    "wonCategoryPrimary": "Světy potřeb/Potraviny a blízké potraviny/Sýry, mléčné výrobky a vejce/Máslo"
  },
  "online": false,
  "price": {
    "price": 19.9,
    "oldPrice": 0,
    "currencyCode": "CZK",
    "basePrice": { "text": "250 g, 1 kg = 79,60 Kč" }
  },
  "lidlPlus": [],
  "eans": [],
  "stockAvailability": {
    "onlineAvailable": false,
    "badgeInfo": {
      "badges": [{
        "text": "Pouze v prodejnách od 17.09. - 20.09.",
        "type": "IN_STORE_FROM_FUTURE_DATE_RANGE"
      }]
    }
  },
  "storeStartDate": 1789596000,
  "storeEndDate": 1789941599
}
```

To je přesně pár leták ↔ web z zadání: leták „Máslo 250 g 19,90“ vs web „MILKPOL Máslo 250 g 19,90 p10044513“.

JSON-LD `availability: OutOfStock` **nelze** brát jako „není v prodejně“. Znamená jen „není online“. Správně: `source_type=website`, `sales_channel=store`, `price_type=promo`.

---

## CURRENT DB WRITE

### Leták (ostrý)

| Tabulka | Kdo zapisuje | Poznámka |
|---|---|---|
| Storage `leaflet-intake` | `/api/intake` + cron | PDF originál. **Ne** produktové JPG do product-types. |
| `leaflet_pdf_intake` | `ingestOriginalPdf` | UNIQUE logika sha256. |
| `leaflet_pdf_pages` | page split | PNG stránek (evidence). |
| `imports` | `ensureImport` | Klíč `leaflet-staging:{bucket}:{path}` — **ne checksum**. |
| `leaflet_documents` | `processLeafletPdf` upsert | UNIQUE `(storage_bucket, storage_path)`. |
| `leaflet_page_processing` | per page | status completed/failed. |
| `leaflet_item_candidates` | extractor upsert | UNIQUE `(leaflet_id, candidate_key)`. Nic se neschvaluje samo. |
| `leaflet_item_review_audit` | extract/approve | audit. |
| `offers_raw` | jen po `approve` | 1 řádek = 1 schválený kandidát. |
| `offers_quarantine` | commit / chybějící pole | |
| `leaflet_notification_outbox` | po dokončení PDF | |

Crop produktu se **neukládá jako canonical product image**. U layoutu je `source_bbox` v kandidátovi. U vision se crop drží v RAM. To je správně jako source evidence.

### Web (existující collector v leaflet-review-app)

| Tabulka | Funkce |
|---|---|
| `catalog_discovered_urls` | sitemap discovery |
| `catalog_collector_runs` / `catalog_fetches` | běh |
| `retailer_products` | UNIQUE `(retailer_id, external_id)` — dnes `external_id="10044513"` **bez** `p` |
| `retailer_offers_current` | aktuální cena |
| `retailer_price_observations` | denní fingerprint |
| `canonical_products` / `product_matches` | `autoMatchRetailerProduct` — **to v pilotu nechceme spouštět z parseru** |

Cron: `GET /api/cron/fetch-lidl-products`. Adapter `lib/catalog-collector/lidl.ts` parsuje **JSON-LD produktové stránky**, ne kategorii.

Živý sitemap index `https://www.lidl.cz/static/sitemap.xml` teď obsahuje jen pages + store-finder. **Product sitemap v indexu není.** Celý sitemap collector je proto pro pilot křehký. Stabilnější je SSR payload kategorie `/c/potraviny-a-napoje/s10068374` (a analogická drogerie), plus JSON-LD / Nuxt na `/p/{slug}/p{id}`.

`robots.txt` (16. 9. 2026) **povoluje** `/p/`. Zakazuje `*productsOnly=*`, `*idsOnly=*`, `*?offset=*`. Interní listing API s těmito query parametry **nepoužívat**.

### Setrik.cz dnes

Tabulky `source_items`, `sales_channel`, `price_type` **neexistují**.
Veřejný frontend čte `offers_raw` / `offers_visible`.
Badge zdroje: `trustedSourceLabel` v `src/lib/offerDetailViewModel.ts` umí jen `source_type === "flyer"` → `"Leták"`. Ostrý parser zapisuje `leaflet`, takže badge na detailu nabídky **není vidět**.

---

## ENV (leaflet-review-app)

Z `.env.example` + kód:

| Proměnná | Účel |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Auth + Storage + PostgREST |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (alias `ANON_KEY`) | browser/SSR |
| `SUPABASE_SERVICE_ROLE_KEY` | admin, obchází RLS |
| `SUPABASE_DB_URL` / `DATABASE_URL` | `lib/db/pg.ts` transakční `/api/commit` — **chybí v .env.example** |
| `OPENAI_API_KEY`, `OPENAI_VISION_MODEL`, `OPENAI_BASE_URL` | vision větev |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | default vision |
| `EXTRACTION_PROVIDER` | `openai` / `gemini` |
| `LEAFLET_PARSE_MOCK` | vynutit mock |
| `CRON_SECRET` | cron + process authorize |

Žádný `NEXT_PUBLIC_*` service role.

### Jde připojit na Setrik Clean?

**Ano, stejnými třemi Supabase env** (URL + publishable + service role). Shared runtime SQL je v obou repo (`20260916_shared_runtime_rebuild` + hardening + compatibility). Clean už má parser tabulky.

Podmínky:

1. Service role musí být z **Clean** projektu (`hghbllmoecgjltzyfljk`), ne ze starého mrtvého.
2. Bucket `leaflet-intake` musí existovat. Org má Storage overage — PDF intake znovu plní Storage. Produktové obrázky do Storage **nedávat**.
3. Transakční commit potřebuje `SUPABASE_DB_URL`. Approve přes supabase-js service role obejde pg pool.
4. Auth/`admin_users` musí sedět, jinak operator API 403.
5. Parser **nesmí** v tomto pilotu volat `autoMatchRetailerProduct` do `canonical_products`. Matching patří do Setrik ingest vrstvy.

---

## FUNGUJE PARSER END-TO-END?

| Cesta | Stav |
|---|---|
| Unit testy layout/OCR/map-offers/pdf-intake | Ano, v leaflet-review-app (`test:leaflet-review-workflow`, `test:map-offers`, Billa gold). |
| Cron Lidl PDF → candidates (textové PDF) | Navrženo a napojené. Lidl Schwarz PDF má text layer, takže layout extraktor je reálný, ne jen OCR. |
| Operator approve → `offers_raw` | Ano, pokud je `valid_to` + název + cena. |
| `/upload` „AI kontrola“ → approve | **Ne.** Contract mismatch process vs. UI. |
| Vision bez API klíče | Mock 8 řádků, ne reálný leták. |
| Web collector JSON-LD | Parser produktu ano (test `test-catalog-lidl-parser.mts`). Discovery přes aktuální sitemap **ne**. Kategorie SSR payload collector **nemá**. |
| Zápis do `source_items` / dvě nabídky leták+web | **Neexistuje.** Dnes se leták maže do `offers_raw` a web do `retailer_products`. |
| Tento cloud běh ověřil živý Vercel+Clean E2E | Ne — bez operator session a bez zápisu do Clean. |

---

## CO JE POTŘEBA ZMĚNIT

Konkrétní seznam pro pilot. **Ne** generic crawler, **ne** další parser tracking tabulky, **ne** GTIN katalog, **ne** image generation.

### V leaflet-review-app (minimálně, později)

1. Nepřepisovat extraktor. Brát `ExtractedCandidate` / `LidlPageOffer` jako fakta.
2. Nechat crop jen jako evidence (`source_bbox` / page PNG).
3. Opravit UI contract `/upload` AI **nebo** v pilotu používat jen cron + `/api/leaflet-review`.
4. Web: **ne** sitemap-only generic runner. Číst SSR payload kategorie food (+ drogerie). Product page: Nuxt JSON před JSON-LD, protože JSON-LD nemá channel/validitu/brand/quantity.
5. `external_id` sjednotit na `p10044513` (URL identita). Dnešní collector ukládá `10044513`.
6. Nestahovat retailer obrázky do Storage. Nechat `image_url`.
7. Vypnout auto-match do canonical catalogu z collectoru.

### V setrik.cz (pilot, další krok D+)

1. Additive SQL: `imports` checksum unique `(retailer_id, source_type, source_checksum)`; `source_items`; `products`; `offers` s `source_type` + `sales_channel` + `price_type`; `offer_price_history`. Bez DROP `offers_raw`.
2. Adapter v `src/lib/lidl-pilot/` (návrh níže, kód v tomto PR).
3. Idempotentní leaflet ingest: SHA-256 PDF → jeden import.
4. Leaflet fingerprint: `import_id + page_number + normalized_name + quantity + unit + price + bbox`.
5. Website ingest jen food/drugstore z `/c/potraviny-a-napoje/s10068374` (+ drogerie kategorie). UNIQUE `(lidl, p{id})`. Unchanged → `last_seen_at`. Price change → update offer + history.
6. Matching leták↔web: external_id → GTIN → alias → deterministic (retailer, brand, normalized_name, qty, unit, price, date overlap). **Ne** match jen podle ceny. Fuzzy až nakonec. Výsledek: 1 product, 2 source_items, 2 offers.
7. Filter sortimentu v adapteru, ne v parseru.
8. UI badge: Akční leták / Web Lidl + Pouze v prodejnách / E-shop / Lidl Plus. `/akce` primárně leaflet promo. `trustedSourceLabel` dnes ignoruje `leaflet`.
9. GTIN prázdné nesmí blokovat insert.

---

## C) MINIMÁLNÍ ADAPTER parser → source_items

Soubory v tomto PR (zatím jen mapping, žádný DB write):

- `src/lib/lidl-pilot/types.ts`
- `src/lib/lidl-pilot/leafletToSourceItem.ts`
- `src/lib/lidl-pilot/websiteToSourceItem.ts`
- `src/lib/lidl-pilot/pilotScope.ts`

Pravidla:

| Vstup | `source_type` | `sales_channel` | `price_type` |
|---|---|---|---|
| Leták kandidát | `leaflet` | `store` | `club` pokud loyalty cena, jinak `promo` |
| Web `online=false`, badge in-store | `website` | `store` | `promo` pokud sleva/letákové datum, `club` pokud Lidl Plus, jinak `regular` |
| Web `online=true` i store | `website` | `both` | dtto |
| Web jen e-shop | `website` | `online` | dtto |

`external_id`: web `p10044513`; leták `null`.
`gtin`: kopírovat pokud je, nikdy required.
Obrázek webu: `image_url` + `image_source=retailer`.
Obrázek letáku: crop URL jen jako evidence, ne canonical image.

Mapping leták:

| Parser pole | source_item |
|---|---|
| `product_name` / `extracted_name` | `raw_name` |
| `brand` | `raw_brand` (smí být null) |
| `pack_unit_qty` | `raw_quantity` |
| `pack_unit` | `raw_unit` |
| `price_sale` / `price_total` | `raw_price` |
| `price_standard` | `raw_regular_price` |
| `item_valid_*` else `leaflet_valid_*` | `valid_from` / `valid_to` |
| `page_no` | `page_number` |
| `source_bbox` / `ocr_crop_bbox` | `bounding_box` |
| — | `category` z `pilotScope` (parser category ignorovat pokud null/garbage) |

Příklad výstupu adapteru pro leták Máslo:

```json
{
  "retailer_id": "lidl",
  "source_type": "leaflet",
  "sales_channel": "store",
  "price_type": "promo",
  "external_id": null,
  "raw_name": "Máslo",
  "raw_brand": null,
  "raw_quantity": 250,
  "raw_unit": "g",
  "raw_price": 19.9,
  "raw_regular_price": null,
  "valid_from": "2026-09-17",
  "valid_to": "2026-09-20",
  "page_number": 1,
  "raw_image_url": null,
  "category": "food",
  "gtin": null
}
```

Příklad výstupu adapteru pro web MILKPOL Máslo: 1 canonical později, **samostatný** source_item / offer (`website` + `store` + `promo`), `external_id: "p10044513"`, `image_source: "retailer"`.

Další krok D začíná až po odsouhlasení tohoto mappingu: idempotentní ingest jednoho Lidl PDF do `imports` + `source_items`.
