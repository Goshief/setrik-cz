# OFF monitoring SQL (minimal viable monitoring)

Tento dokument je záměrně minimalistický: pár SQL dotazů, které stačí spouštět ručně
v Supabase SQL editoru bez nasazení velkého analytics systému.

Primární tabulka:

- `public.product_type_generation_requests`

Relevantní sloupce:

- lifecycle: `status` (`pending|processing|done|error`)
- candidate status: `image_status` (`none|suggested|approved|rejected`)
- candidate metadata: `candidate_image_source`, `candidate_image_confidence`, `product_name`
- audit/timing: `created_at`, `updated_at`
- error context: `error_note`

---

## 1) Počet requestů podle `image_status`

```sql
select
  image_status,
  count(*) as cnt
from public.product_type_generation_requests
group by image_status
order by cnt desc;
```

## 2) Počet requestů podle `candidate_image_source`

```sql
select
  coalesce(nullif(trim(candidate_image_source), ''), 'unknown') as candidate_source,
  count(*) as cnt
from public.product_type_generation_requests
group by 1
order by cnt desc;
```

## 3) Approved vs rejected za posledních 24h / 7 dní

### Posledních 24h

```sql
select
  image_status,
  count(*) as cnt
from public.product_type_generation_requests
where updated_at >= now() - interval '24 hours'
  and image_status in ('approved', 'rejected')
group by image_status
order by image_status;
```

### Posledních 7 dní

```sql
select
  image_status,
  count(*) as cnt
from public.product_type_generation_requests
where updated_at >= now() - interval '7 days'
  and image_status in ('approved', 'rejected')
group by image_status
order by image_status;
```

## 4) Nejčastější produkty s rejected kandidátem

```sql
select
  coalesce(nullif(trim(product_name), ''), '(unknown)') as product_name,
  count(*) as rejected_cnt
from public.product_type_generation_requests
where image_status = 'rejected'
group by 1
order by rejected_cnt desc
limit 20;
```

## 5) Requesty, kde approve selhal nebo zůstaly viset

Poznámka: systém má dva stavy, které stojí za kontrolu:

- lifecycle `status = error` (request processing fail)
- dlouho neuzavřené requesty v `pending|processing`

### Lifecycle error

```sql
select
  id,
  product_name,
  status,
  image_status,
  error_note,
  created_at,
  updated_at
from public.product_type_generation_requests
where status = 'error'
order by updated_at desc
limit 100;
```

### Visící requesty (>24h bez dokončení)

```sql
select
  id,
  product_name,
  status,
  image_status,
  candidate_image_source,
  created_at,
  updated_at
from public.product_type_generation_requests
where status in ('pending', 'processing')
  and created_at < now() - interval '24 hours'
order by created_at asc
limit 100;
```

## 6) Kandidáti s vysokým confidence, které byly rejectnuté

Threshold můžeš upravit (default 0.80).

```sql
select
  id,
  product_name,
  candidate_image_source,
  candidate_image_confidence,
  candidate_image_label,
  candidate_external_id,
  updated_at
from public.product_type_generation_requests
where image_status = 'rejected'
  and candidate_image_confidence is not null
  and candidate_image_confidence >= 0.80
order by candidate_image_confidence desc, updated_at desc
limit 100;
```

## 7) Kandidáti bez approve po delší době

```sql
select
  id,
  product_name,
  status,
  image_status,
  candidate_image_source,
  candidate_image_confidence,
  created_at,
  updated_at
from public.product_type_generation_requests
where image_status = 'suggested'
  and created_at < now() - interval '24 hours'
order by created_at asc
limit 200;
```

---

## Doporučené minimum pro první den

Spouštěj každé 2-4 hodiny:

1. query **#3** (approved vs rejected 24h)
2. query **#5** (error + visící requesty)
3. query **#7** (staré suggested bez rozhodnutí)
4. query **#6** (high-confidence rejected)

Tyto 4 dotazy dají rychle signal:

- kvalita kandidátů,
- provozní stabilita flow,
- backlog operátora,
- potenciální false-negative reject rozhodnutí.

---

## Jak monitoring používat (operational mode)

- Otevři Supabase SQL editor a spusť dotazy #1-#7 v pořadí (rychlý průchod zabere cca 5-10 minut).
- Výsledky ukládej do krátkého provozního logu (čas + kdo kontroloval + anomálie + akce).
- Když je anomálie, ověř ji hned v admin UI na `image-generation-requests`.
- Pokud se problém potvrzuje ve 2 po sobě jdoucích kontrolách, eskaluj a zvaž stop rolloutu.

### Praktické stop-signály (minimum)

- `approved` záznamy bez `approved_image_key` > 0.
- výrazný nárůst `status = error` nebo dlouhých `processing` requestů.
- skokový nárůst high-confidence rejectů bez zjevného důvodu.
- viditelná regrese v adminu/Šetříku po approve operacích.

---

## Kde by šel přidat drobný přehled v adminu (bez velkého zásahu)

Nejvhodnější místo je stránka:

- `leaflet-review-app` -> `image-generation-requests`

Minimal variant:

- nahoře 3-4 badge metriky (24h):
  - approved count
  - rejected count
  - pending/processing older-than-24h
  - error count

Realizace může být později přes jednoduchý server-side agregační select bez nového analytics stacku.

