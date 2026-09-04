create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  image_url text not null,
  alt_text text,
  source_type text not null default 'store_product',
  source_store_product_id uuid references public.store_products(id) on delete set null,
  confidence numeric(4,3) not null default 0.900,
  review_status text not null default 'auto',
  is_primary boolean not null default false,
  is_active boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_images_url_https check (image_url ~ '^https://'),
  constraint product_images_source_type check (source_type in ('store_product','offer','manual','external')),
  constraint product_images_review_status check (review_status in ('auto','approved','rejected')),
  constraint product_images_confidence check (confidence >= 0 and confidence <= 1),
  constraint product_images_product_url_unique unique (product_id, image_url)
);

create index if not exists product_images_product_idx on public.product_images(product_id);
create unique index if not exists product_images_one_primary_per_product_idx
  on public.product_images(product_id)
  where is_primary and is_active;

create or replace function public.set_product_images_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_product_images_updated_at on public.product_images;
create trigger trg_product_images_updated_at
before update on public.product_images
for each row execute function public.set_product_images_updated_at();

create or replace function public.enforce_single_primary_product_image()
returns trigger language plpgsql as $$
begin
  if new.is_primary and new.is_active then
    update public.product_images
       set is_primary = false
     where product_id = new.product_id
       and id <> new.id
       and is_primary;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_product_images_single_primary on public.product_images;
create trigger trg_product_images_single_primary
before insert or update of is_primary, is_active, product_id on public.product_images
for each row execute function public.enforce_single_primary_product_image();

insert into public.product_images (
  product_id, image_url, alt_text, source_type, source_store_product_id,
  confidence, review_status, is_primary, metadata
)
select p.id,
       min(sp.source_image_url),
       p.name,
       'store_product',
       min(sp.id::text)::uuid,
       0.900,
       'auto',
       true,
       jsonb_build_object(
         'backfill_source','store_products',
         'backfill_version','20260904-product-images-v1'
       )
from public.products p
join public.store_products sp
  on sp.product_id = p.id
 and sp.is_active
where p.is_active
  and sp.source_image_url is not null
  and btrim(sp.source_image_url) <> ''
group by p.id, p.name
on conflict (product_id, image_url) do nothing;

create or replace function public.sync_store_product_image_to_product_images()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  make_primary boolean;
begin
  if new.source_image_url is null
     or btrim(new.source_image_url) = ''
     or new.source_image_url !~ '^https://' then
    return new;
  end if;

  select not exists (
    select 1
    from public.product_images pi
    where pi.product_id = new.product_id
      and pi.is_primary
      and pi.is_active
  ) into make_primary;

  insert into public.product_images (
    product_id, image_url, alt_text, source_type, source_store_product_id,
    confidence, review_status, is_primary, metadata
  ) values (
    new.product_id,
    new.source_image_url,
    new.external_name,
    'store_product',
    new.id,
    0.900,
    'auto',
    make_primary,
    jsonb_build_object('synced_from','store_products')
  )
  on conflict (product_id, image_url) do update
    set source_store_product_id = coalesce(
          public.product_images.source_store_product_id,
          excluded.source_store_product_id
        ),
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists trg_sync_store_product_image on public.store_products;
create trigger trg_sync_store_product_image
after insert or update of source_image_url, product_id on public.store_products
for each row execute function public.sync_store_product_image_to_product_images();

alter table public.product_images enable row level security;

drop policy if exists product_images_public_read on public.product_images;
create policy product_images_public_read
on public.product_images
for select
to anon, authenticated
using (is_active and review_status <> 'rejected');

drop policy if exists product_images_service_all on public.product_images;
create policy product_images_service_all
on public.product_images
for all
to service_role
using (true)
with check (true);

grant select on public.product_images to anon, authenticated;
grant all on public.product_images to service_role;

create or replace function public.get_primary_product_image_for_offer(p_offer_id bigint)
returns table(image_url text, alt_text text)
language sql
stable
security definer
set search_path = public
as $$
  select pi.image_url, pi.alt_text
  from public.offers_raw o
  join public.store_products sp on sp.id = o.store_product_id
  join public.product_images pi on pi.product_id = sp.product_id
  where o.id = p_offer_id
    and pi.is_primary
    and pi.is_active
    and pi.review_status <> 'rejected'
  order by
    case pi.review_status when 'approved' then 0 else 1 end,
    pi.confidence desc,
    pi.created_at
  limit 1;
$$;

revoke all on function public.get_primary_product_image_for_offer(bigint) from public;
grant execute on function public.get_primary_product_image_for_offer(bigint)
  to anon, authenticated, service_role;
