# OFF first day monitoring

## Co sledovat první den

- Stabilitu OFF lookupu (timeouty, síťové chyby, nevalidní odpovědi).
- Stabilitu approve flow do interního storage (`product-types` bucket).
- Poměr `suggested -> approved/rejected`.
- Nekonzistence dat (`approved` bez `approved_image_key`) - musí být 0.
- Reálné UI chování:
  - admin `image-generation-requests`
  - Šetřík produktové karty po approve.

## SQL dotazy / admin pohledy

```sql
-- 1) Počet requestů podle image_status (24h)
select image_status, count(*)
from public.product_type_generation_requests
where created_at >= now() - interval '24 hours'
group by image_status
order by image_status;
```

```sql
-- 2) Počet requestů podle candidate_image_source (24h)
select coalesce(candidate_image_source, 'none') as candidate_image_source, count(*)
from public.product_type_generation_requests
where created_at >= now() - interval '24 hours'
group by coalesce(candidate_image_source, 'none')
order by count(*) desc;
```

```sql
-- 3) Approved vs rejected za 24h
select image_status, count(*)
from public.product_type_generation_requests
where updated_at >= now() - interval '24 hours'
  and image_status in ('approved', 'rejected')
group by image_status
order by image_status;
```

```sql
-- 4) Approved vs rejected za 7 dní
select image_status, count(*)
from public.product_type_generation_requests
where updated_at >= now() - interval '7 days'
  and image_status in ('approved', 'rejected')
group by image_status
order by image_status;
```

```sql
-- 5) Nejčastější produkty s rejected kandidátem (7 dní)
select product_name, count(*) as rejected_count
from public.product_type_generation_requests
where updated_at >= now() - interval '7 days'
  and image_status = 'rejected'
group by product_name
order by rejected_count desc
limit 20;
```

```sql
-- 6) Approve selhal / request zůstal viset (processing dlouho)
select id, product_name, status, image_status, updated_at
from public.product_type_generation_requests
where (status = 'processing' and updated_at < now() - interval '30 minutes')
   or (image_status = 'approved' and (approved_image_key is null or trim(approved_image_key) = ''))
order by updated_at asc
limit 100;
```

```sql
-- 7) High-confidence kandidáti, které admin rejectnul (7 dní)
select id, product_name, candidate_image_confidence, candidate_image_label, updated_at
from public.product_type_generation_requests
where image_status = 'rejected'
  and candidate_image_confidence is not null
  and candidate_image_confidence >= 0.85
  and updated_at >= now() - interval '7 days'
order by candidate_image_confidence desc, updated_at desc
limit 50;
```

```sql
-- 8) Kandidáti bez approve po delší době
select id, product_name, image_status, candidate_image_source, created_at, updated_at
from public.product_type_generation_requests
where image_status = 'suggested'
  and created_at < now() - interval '24 hours'
order by created_at asc
limit 100;
```

Admin pohledy:
- `leaflet-review-app` -> `/image-generation-requests` (candidate preview + approve/reject akce)
- `setrik` -> `/prehled` (ověření renderu po approved key)

## Jak poznat špatný rollout

- Výrazný nárůst requestů ve stavu `processing` bez dokončení.
- `approved` requesty bez `approved_image_key` (nenulový počet).
- Náhlý spike `rejected` u high-confidence kandidátů.
- Regresní nárůst placeholderů "Bez obrázku" u produktů čerstvě approve.
- OFF/storage chyby překračují interní toleranci (např. >10% za 30 min).

## Kdy rollout stopnout

- Data konzistence je porušená (`approved` bez interního key).
- Approve flow selhává opakovaně a ovlivňuje běžný provoz adminu.
- Uživatelé hlásí viditelné regrese v adminu nebo v Šetříku.
- Chyby OFF/storage drží vysokou hladinu i po krátké stabilizační periodě.

V takové situaci:
1. pozastavit OFF candidate trigger,
2. pokračovat pouze manuálním workflow,
3. analyzovat incident a znovu pustit rollout až po fixu.

