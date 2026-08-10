-- Indexy pro filtry na homepage (store_id, category, platnost).
-- Spusť v Supabase SQL Editoru. IF NOT EXISTS je bezpečné při opakovaném běhu.

create index if not exists idx_offers_raw_store_id on public.offers_raw (store_id);

create index if not exists idx_offers_raw_category on public.offers_raw (category);

create index if not exists idx_offers_raw_valid_from on public.offers_raw (valid_from);

create index if not exists idx_offers_raw_valid_to on public.offers_raw (valid_to);
