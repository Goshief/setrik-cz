-- Spusť v Supabase: SQL Editor → New query
-- (nebo přes migrace, pokud je používáš)

-- 1) Tabulka importů (jedna dávka = jeden řádek)
create table if not exists public.imports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  source text null,
  meta jsonb null default '{}'::jsonb
);

-- 2) offers_raw – doplnění import_id, pokud ještě není
alter table public.offers_raw
  add column if not exists import_id bigint null references public.imports (id) on delete set null;

create index if not exists idx_offers_raw_import_id on public.offers_raw (import_id);

-- 3) Karanténa – řádky bez valid_to (nebo jiné problémy)
-- payload = JSON stejného tvaru jako řádek produktu, který přišel z importu
create table if not exists public.offers_quarantine (
  id bigint generated always as identity primary key,
  import_id bigint not null references public.imports (id) on delete cascade,
  quarantine_reason text not null,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_offers_quarantine_import_id on public.offers_quarantine (import_id);

comment on table public.offers_quarantine is
  'Produkty z importu, které neprošly pravidly pro offers_raw (quarantine_reason).';

-- RLS: podle tvého nastavení – anon často jen přidá politiky pro INSERT přes service role
-- nebo povolíš insert jen pro authenticated. Tady neřešíme konkrétní politiky.
