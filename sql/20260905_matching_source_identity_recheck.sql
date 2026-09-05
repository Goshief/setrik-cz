-- Task 7: source identity may arrive after the offer was first inserted. In that case the
-- old family-key link must not short-circuit GTIN/external-id matching.
create or replace function public.set_offer_source_identity(
  p_offer_id bigint,
  p_ean text default null,
  p_source_external_id text default null
)
returns public.product_match_decisions
language plpgsql
security invoker
set search_path=public
as $$
declare
  g text;
  external_key text:=nullif(btrim(p_source_external_id),'');
begin
  g:=public.normalize_gtin(p_ean);
  if g is not null and not public.is_valid_gtin(g) then
    raise exception 'invalid GTIN/EAN: %',p_ean;
  end if;

  update public.offers_raw set
    ean=g,
    source_external_id=external_key,
    store_product_id=case when g is not null or external_key is not null then null else store_product_id end
  where id=p_offer_id;
  if not found then raise exception 'offer % not found',p_offer_id; end if;

  return public.evaluate_offer_product_match(p_offer_id,true);
end;
$$;

revoke all on function public.set_offer_source_identity(bigint,text,text) from public,anon,authenticated;
grant execute on function public.set_offer_source_identity(bigint,text,text) to service_role;
