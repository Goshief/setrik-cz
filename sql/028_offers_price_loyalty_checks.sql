-- Konzistence cen: věrnostní cena + logika před/po slevě.
-- Spusťte až po tom, co tabulky `offers_raw` / `offers_quarantine` tyto sloupce mají.

-- ─── offers_raw ───────────────────────────────────────────────────────────

alter table public.offers_raw
  drop constraint if exists offers_raw_loyalty_consistency_chk;

alter table public.offers_raw
  add constraint offers_raw_loyalty_consistency_chk
  check (
    (has_loyalty_card_price is true and price_with_loyalty_card is not null)
    or (has_loyalty_card_price is not true)
  );

alter table public.offers_raw
  drop constraint if exists offers_raw_price_logic_chk;

alter table public.offers_raw
  add constraint offers_raw_price_logic_chk
  check (
    (price_standard is null or price_standard >= 0)
    and (price_after_sale is null or price_after_sale >= 0)
    and (price_with_loyalty_card is null or price_with_loyalty_card >= 0)
    and (price_standard is null or price_after_sale is null or price_after_sale <= price_standard)
    and (price_standard is null or price_with_loyalty_card is null or price_with_loyalty_card <= price_standard)
  );

-- ─── offers_quarantine ───────────────────────────────────────────────────

alter table public.offers_quarantine
  drop constraint if exists offers_quarantine_loyalty_consistency_chk;

alter table public.offers_quarantine
  add constraint offers_quarantine_loyalty_consistency_chk
  check (
    (has_loyalty_card_price is true and price_with_loyalty_card is not null)
    or (has_loyalty_card_price is not true)
  );

-- Pozn.: Aplikace čte `public.offers_visible` — ujistěte se, že view propaguje
-- price_standard, price_after_sale, price_with_loyalty_card, has_loyalty_card_price, promo_type.
