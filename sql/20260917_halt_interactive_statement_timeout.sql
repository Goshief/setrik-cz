-- Cap interactive PostgREST roles so one unoptimized request cannot exhaust
-- EBS IO. service_role stays unchanged for export, admin, and migrations.

alter role anon set statement_timeout = '2s';
alter role authenticated set statement_timeout = '2s';
alter role authenticator set statement_timeout = '2s';

create index if not exists product_match_learning_rules_source_offer_id_idx
  on public.product_match_learning_rules (source_offer_id);

create index if not exists idx_offers_raw_valid_to_from
  on public.offers_raw (valid_to, valid_from desc);
