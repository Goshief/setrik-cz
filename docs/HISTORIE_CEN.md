# Historie cen (`offer_price_snapshots`)

Historie se čte výhradně z append-only tabulky `public.offer_price_snapshots`.
Aktuální řádek v `offers_raw` není časová řada a nesmí se za ni vydávat.

- `025_offer_price_snapshots.sql` založilo původní tabulku.
- `040_offer_price_snapshots_hardening.sql` navazuje privátní trigger funkcí,
  doplňuje produktovou rodinu, indexy, read-only veřejný přístup a idempotentní backfill.
- INSERT nebo skutečná změna `price_total` vytvoří další revizi.
- Stejný `offers_raw_id + snapshot_revision` nelze vložit dvakrát.

Veřejná statistika používá denní minimum stejného produktu, aby počet řetězců
nezkresloval medián. Bez nejméně tří různých dnů a 14 dní historie se zobrazí
jen pravdivé „Historie se teprve sbírá“. „Do zásoby“ je povoleno pouze pro
produkt s explicitně doloženou vhodností k delšímu skladování.

Role anon/authenticated mají jen SELECT. Trigger je `security definer` v
privátním schématu s uzamčeným `search_path` a veřejné role jej nespustí.
