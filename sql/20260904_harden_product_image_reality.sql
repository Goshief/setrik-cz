alter table public.product_images
  add column if not exists image_role text not null default 'representative';

alter table public.product_images
  drop constraint if exists product_images_image_role;
alter table public.product_images
  add constraint product_images_image_role
  check (image_role in ('exact','representative'));

update public.product_images
set review_status = 'rejected',
    is_primary = false,
    is_active = false,
    confidence = 0,
    metadata = metadata || jsonb_build_object('rejected_reason','test_or_placeholder_asset')
where image_url ilike '%placehold.co/%'
   or image_url ilike '%/test-assets/%'
   or image_url ilike '%acmanpnookmmjmlyet.supabase.co/%';

update public.product_images
set image_role = 'representative',
    confidence = least(confidence, 0.650)
where is_active
  and image_url ilike '%/storage/v1/object/public/product-types/%';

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
     or new.source_image_url !~ '^https://'
     or new.source_image_url ilike '%placehold.co/%'
     or new.source_image_url ilike '%/test-assets/%'
     or new.source_image_url ilike '%acmanpnookmmjmlyet.supabase.co/%' then
    return new;
  end if;

  select not exists (
    select 1
    from public.product_images pi
    where pi.product_id = new.product_id
      and pi.is_primary
      and pi.is_active
      and pi.review_status <> 'rejected'
  ) into make_primary;

  insert into public.product_images (
    product_id, image_url, alt_text, source_type, source_store_product_id,
    confidence, review_status, is_primary, is_active, image_role, metadata
  ) values (
    new.product_id,
    new.source_image_url,
    new.external_name,
    'store_product',
    new.id,
    case when new.source_image_url ilike '%/product-types/%' then 0.650 else 0.750 end,
    'auto',
    make_primary,
    true,
    'representative',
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

drop function if exists public.get_primary_product_image_for_offer(bigint);
create function public.get_primary_product_image_for_offer(p_offer_id bigint)
returns table(image_url text, alt_text text, image_role text)
language sql
stable
security definer
set search_path = public
as $$
  select pi.image_url, pi.alt_text, pi.image_role
  from public.offers_raw o
  join public.store_products sp on sp.id = o.store_product_id
  join public.product_images pi on pi.product_id = sp.product_id
  where o.id = p_offer_id
    and pi.is_primary
    and pi.is_active
    and pi.review_status <> 'rejected'
  order by
    case when pi.image_role = 'exact' then 0 else 1 end,
    case pi.review_status when 'approved' then 0 else 1 end,
    pi.confidence desc,
    pi.created_at
  limit 1;
$$;

revoke all on function public.get_primary_product_image_for_offer(bigint) from public;
grant execute on function public.get_primary_product_image_for_offer(bigint)
  to anon, authenticated, service_role;
