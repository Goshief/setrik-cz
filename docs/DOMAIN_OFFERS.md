# Doménová vrstva nabídek (Šetřík)

## Vstup

- SQL view `public.offers_visible` (stejné dotazy jako dřív přes `fetchOffersForHome`).

## Centrální pipeline (`runUserFacingOfferPipeline`)

1. **Platnost** — `valid_to < dnes (UTC)` → ven z uživatelského feedu.
2. **Publikační režim** — `NEXT_PUBLIC_OFFERS_PIPELINE_MODE`:
   - `legacy` (výchozí): blokuje jen QA stavy (`review`, `missing_packaging`, …).
   - `strict`: jen `published` / `approved` / `live`.
3. **Tvrdé validace** — chybějící `valid_from`, neplatná cena.
4. **Deduplikace** — identita `produkt + obchod + promo + platnost + cena` (viz `offerIdentityKey`).

## Kde se používá

- `/` (tabulka), `/prehled`, `/nabidkova-karta`, CSV export — po pipeline.
- `/api/health/metrics` — metriky.
- `/admin/qa` — QA nad raw výběrem.

## Doporučení na kartách

- `reason_code` + krátký text z `buildRecommendationEvidence` — bez tvrzení typu „nejlevnější za 3 měsíce“, dokud není historie v datech.

## Testy

```bash
npm run test
```
