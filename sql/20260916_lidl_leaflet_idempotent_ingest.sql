begin;

-- Step D is additive: existing imports/offers_raw flows remain untouched.
alter table public.imports
  add column if not exists retailer_id text,
  add column if not exists source_checksum text;

alter table public.imports
  add constraint imports_source_checksum_sha256_check
    check (source_checksum is null or source_checksum ~ '^[0-9a-f]{64}$'),
  add constraint imports_retailer_source_checksum_key
    unique (retailer_id, source_type, source_checksum);

create table public.source_items (
  id uuid primary key default gen_random_uuid(),
  import_id uuid not null references public.imports(id) on delete cascade,
  retailer_id text not null,
  source_type text not null check (source_type in ('leaflet', 'website')),
  fingerprint text not null check (fingerprint ~ '^[0-9a-f]{64}$'),
  external_id text,
  gtin text,
  raw_name text not null check (btrim(raw_name) <> ''),
  raw_brand text,
  raw_quantity numeric,
  raw_unit text,
  raw_price numeric(12, 4) not null check (raw_price > 0),
  raw_regular_price numeric(12, 4),
  unit_price numeric(14, 4),
  unit_price_basis text,
  category text not null check (category in ('food', 'non_alcoholic_drink', 'drugstore')),
  valid_from date,
  valid_to date,
  page_number integer not null check (page_number > 0),
  source_bbox jsonb check (source_bbox is null or jsonb_typeof(source_bbox) = 'object'),
  source_payload jsonb not null default '{}'::jsonb check (jsonb_typeof(source_payload) = 'object'),
  created_at timestamptz not null default now(),
  constraint source_items_import_fingerprint_key unique (import_id, fingerprint),
  constraint source_items_lidl_leaflet_identity_check check (
    retailer_id <> 'lidl'
    or source_type <> 'leaflet'
    or (external_id is null and gtin is null)
  )
);

create index source_items_retailer_id_idx on public.source_items (retailer_id);

create table public.offers (
  id uuid primary key default gen_random_uuid(),
  source_item_id uuid not null references public.source_items(id) on delete cascade,
  import_id uuid not null references public.imports(id) on delete cascade,
  retailer_id text not null,
  source_type text not null check (source_type in ('leaflet', 'website')),
  sales_channel text not null check (sales_channel in ('store', 'online', 'both', 'unknown')),
  price_type text not null check (price_type in ('regular', 'promo', 'club', 'unknown')),
  price numeric(12, 4) not null check (price > 0),
  regular_price numeric(12, 4),
  currency text not null default 'CZK' check (currency = 'CZK'),
  valid_from date,
  valid_to date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint offers_source_item_id_key unique (source_item_id)
);

create index offers_import_id_idx on public.offers (import_id);
create index offers_retailer_id_idx on public.offers (retailer_id);

alter table public.source_items enable row level security;
alter table public.offers enable row level security;

revoke all on table public.source_items from public, anon, authenticated;
revoke all on table public.offers from public, anon, authenticated;
grant select, insert, update on table public.source_items to service_role;
grant select, insert, update on table public.offers to service_role;

create or replace function public.ingest_lidl_leaflet(
  p_source_checksum text,
  p_pdf_bytes bigint,
  p_items jsonb,
  p_filename text default null,
  p_source_url text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_import_id uuid;
  v_import_created boolean := false;
  v_item jsonb;
  v_source_item_id uuid;
  v_source_item_created boolean;
  v_offer_id uuid;
  v_source_items_created integer := 0;
  v_source_items_reused integer := 0;
  v_offers_created integer := 0;
  v_offers_reused integer := 0;
  v_skipped_out_of_scope integer := 0;
  v_price numeric;
begin
  if p_source_checksum !~ '^[0-9a-f]{64}$' then
    raise exception 'source checksum must be a lowercase SHA-256 digest';
  end if;
  if p_pdf_bytes is null or p_pdf_bytes <= 0 then
    raise exception 'PDF byte length must be positive';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'items must be a JSON array';
  end if;

  insert into public.imports (
    retailer_id,
    source_type,
    source_checksum,
    filename,
    source_url,
    bytes,
    status
  ) values (
    'lidl',
    'leaflet',
    p_source_checksum,
    nullif(btrim(p_filename), ''),
    nullif(btrim(p_source_url), ''),
    p_pdf_bytes,
    'completed'
  )
  on conflict (retailer_id, source_type, source_checksum) do nothing
  returning id into v_import_id;

  if found then
    v_import_created := true;
  else
    select id
      into strict v_import_id
      from public.imports
     where retailer_id = 'lidl'
       and source_type = 'leaflet'
       and source_checksum = p_source_checksum;
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if jsonb_typeof(v_item) <> 'object' then
      raise exception 'each item must be a JSON object';
    end if;

    if not coalesce((v_item ->> 'in_scope')::boolean, false) then
      v_skipped_out_of_scope := v_skipped_out_of_scope + 1;
      continue;
    end if;

    if v_item ->> 'retailer_id' <> 'lidl'
       or v_item ->> 'source_type' <> 'leaflet'
       or v_item ->> 'sales_channel' <> 'store'
       or v_item ->> 'price_type' not in ('promo', 'club')
       or v_item ->> 'category' not in ('food', 'non_alcoholic_drink', 'drugstore')
       or coalesce(v_item ->> 'external_id', '') <> ''
       or coalesce(v_item ->> 'gtin', '') <> ''
       or coalesce(v_item ->> 'fingerprint', '') !~ '^[0-9a-f]{64}$'
       or jsonb_typeof(v_item -> 'raw_price') <> 'number'
       or (v_item ->> 'raw_price')::numeric <= 0
       or coalesce((v_item ->> 'page_number')::integer, 0) <= 0 then
      raise exception 'invalid in-scope Lidl leaflet item: %', v_item;
    end if;

    v_source_item_id := null;
    insert into public.source_items (
      import_id,
      retailer_id,
      source_type,
      fingerprint,
      external_id,
      gtin,
      raw_name,
      raw_brand,
      raw_quantity,
      raw_unit,
      raw_price,
      raw_regular_price,
      unit_price,
      unit_price_basis,
      category,
      valid_from,
      valid_to,
      page_number,
      source_bbox,
      source_payload
    ) values (
      v_import_id,
      'lidl',
      'leaflet',
      v_item ->> 'fingerprint',
      null,
      null,
      v_item ->> 'raw_name',
      nullif(v_item ->> 'raw_brand', ''),
      (v_item ->> 'raw_quantity')::numeric,
      nullif(v_item ->> 'raw_unit', ''),
      (v_item ->> 'raw_price')::numeric,
      (v_item ->> 'raw_regular_price')::numeric,
      (v_item ->> 'unit_price')::numeric,
      nullif(v_item ->> 'unit_price_basis', ''),
      v_item ->> 'category',
      nullif(v_item ->> 'valid_from', '')::date,
      nullif(v_item ->> 'valid_to', '')::date,
      (v_item ->> 'page_number')::integer,
      case
        when jsonb_typeof(v_item -> 'bounding_box') = 'object' then v_item -> 'bounding_box'
        else null
      end,
      v_item
    )
    on conflict (import_id, fingerprint) do nothing
    returning id into v_source_item_id;

    v_source_item_created := found;
    if v_source_item_created then
      v_source_items_created := v_source_items_created + 1;
    else
      select id
        into strict v_source_item_id
        from public.source_items
       where import_id = v_import_id
         and fingerprint = v_item ->> 'fingerprint';
      v_source_items_reused := v_source_items_reused + 1;
    end if;

    v_price := (v_item ->> 'raw_price')::numeric;
    if v_item ->> 'price_type' = 'club'
       and jsonb_typeof(v_item #> '{loyalty,price}') = 'number' then
      v_price := (v_item #>> '{loyalty,price}')::numeric;
    end if;

    v_offer_id := null;
    insert into public.offers (
      source_item_id,
      import_id,
      retailer_id,
      source_type,
      sales_channel,
      price_type,
      price,
      regular_price,
      currency,
      valid_from,
      valid_to
    ) values (
      v_source_item_id,
      v_import_id,
      'lidl',
      'leaflet',
      'store',
      v_item ->> 'price_type',
      v_price,
      (v_item ->> 'raw_regular_price')::numeric,
      'CZK',
      nullif(v_item ->> 'valid_from', '')::date,
      nullif(v_item ->> 'valid_to', '')::date
    )
    on conflict (source_item_id) do nothing
    returning id into v_offer_id;

    if found then
      v_offers_created := v_offers_created + 1;
    else
      v_offers_reused := v_offers_reused + 1;
    end if;
  end loop;

  return jsonb_build_object(
    'import_id', v_import_id,
    'import_created', v_import_created,
    'source_items_created', v_source_items_created,
    'source_items_reused', v_source_items_reused,
    'offers_created', v_offers_created,
    'offers_reused', v_offers_reused,
    'skipped_out_of_scope', v_skipped_out_of_scope
  );
end;
$$;

revoke all on function public.ingest_lidl_leaflet(text, bigint, jsonb, text, text)
  from public, anon, authenticated;
grant execute on function public.ingest_lidl_leaflet(text, bigint, jsonb, text, text)
  to service_role;

commit;
