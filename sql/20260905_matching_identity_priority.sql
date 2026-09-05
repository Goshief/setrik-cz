-- Task 7: when an importer supplies GTIN/EAN or retailer external id, do not pre-fill the
-- legacy family-key mapping before the identity-first matcher gets a chance to resolve it.
create or replace function public.assign_offer_store_product_id()
returns trigger
language plpgsql
set search_path=public
as $$
declare
  matched_store_product_id uuid;
  explicit_ok boolean:=false;
begin
  if new.store_product_id is not null
     and (tg_op='INSERT' or new.store_product_id is distinct from old.store_product_id) then
    select exists(
      select 1 from public.store_products sp
      where sp.id=new.store_product_id and sp.store_id=new.store_id and sp.is_active=true
    ) into explicit_ok;
    if not explicit_ok then
      raise exception 'store_product % is not an active product of store %',new.store_product_id,new.store_id;
    end if;
    return new;
  end if;

  -- EAN/external-id are stronger evidence than product_family_key. Leave mapping empty so
  -- evaluate_offer_product_match can resolve those identities first.
  if (new.ean is not null and public.is_valid_gtin(new.ean))
     or nullif(btrim(new.source_external_id),'') is not null then
    new.store_product_id:=null;
    return new;
  end if;

  matched_store_product_id:=null;
  if coalesce(btrim(new.store_id),'')<>'' and coalesce(btrim(new.product_family_key),'')<>'' then
    select sp.id into matched_store_product_id
    from public.store_products sp
    where sp.store_product_key=new.store_id||':'||new.product_family_key and sp.is_active=true
    limit 1;
  end if;
  new.store_product_id:=matched_store_product_id;
  return new;
end;
$$;

revoke all on function public.assign_offer_store_product_id() from public,anon,authenticated;
grant execute on function public.assign_offer_store_product_id() to service_role;
