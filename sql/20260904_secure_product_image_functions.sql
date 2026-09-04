create or replace function public.set_product_images_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.enforce_single_primary_product_image()
returns trigger
language plpgsql
set search_path = public
as $$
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

revoke all on function public.set_product_images_updated_at() from public, anon, authenticated;
revoke all on function public.enforce_single_primary_product_image() from public, anon, authenticated;
revoke all on function public.sync_store_product_image_to_product_images() from public, anon, authenticated;

grant execute on function public.set_product_images_updated_at() to service_role;
grant execute on function public.enforce_single_primary_product_image() to service_role;
grant execute on function public.sync_store_product_image_to_product_images() to service_role;
