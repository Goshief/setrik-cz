-- Expose validated current leaflet offers without granting anon/authenticated direct
-- access to offers_raw or leaflet_documents. The function returns only the existing
-- public offers_visible row shape.

drop view if exists public.leaflet_offers_visible;

create or replace function public.get_active_leaflet_offers()
returns setof public.offers_visible
language sql
stable
security definer
set search_path = public
as $$
  select v
  from public.offers_visible v
  where v.source_type = 'leaflet'
    and exists (
      select 1
      from public.offers_raw o
      join public.leaflet_documents d on d.id = o.leaflet_id
      where o.id = v.id
        and d.retailer_id = v.store_id
        and d.valid_from is not null
        and d.valid_to is not null
        and current_date between d.valid_from and d.valid_to
        and current_date between v.valid_from and v.valid_to
    )
$$;

revoke all on function public.get_active_leaflet_offers() from public;
grant execute on function public.get_active_leaflet_offers() to anon, authenticated;
