-- Task 8 reality fix: preserve the multiplication marker long enough to remove the full NxQ package token.
create or replace function public.normalize_match_product_name(p_text text)
returns text
language plpgsql
immutable
set search_path=public
as $$
declare
  t text:=public.normalize_match_text(replace(coalesce(p_text,''),'×',' x '));
begin
  if t is null then return null; end if;
  t:=regexp_replace(t,'(^| )([0-9]+) x ([0-9]+(?:\.[0-9]+)?) *(kg|g|ml|l|ks)( |$)',' ','g');
  t:=regexp_replace(t,'(^| )([0-9]+(?:\.[0-9]+)?) *(kg|g|ml|l|ks)( |$)',' ','g');
  t:=regexp_replace(t,'(^| )(pet|baleni|bal|pack)( |$)',' ','g');
  t:=regexp_replace(t,'[[:space:]]+',' ','g');
  return nullif(btrim(t),'');
end;
$$;

do $$ declare r record; begin
  for r in select id from public.products loop perform public.refresh_product_normalization_profile(r.id); end loop;
  for r in select id from public.offers_raw loop perform public.refresh_offer_normalization_profile(r.id); end loop;
end $$;

revoke all on function public.normalize_match_product_name(text) from public,anon,authenticated;
grant execute on function public.normalize_match_product_name(text) to service_role;
