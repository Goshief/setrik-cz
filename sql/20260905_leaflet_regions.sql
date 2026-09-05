alter table public.leaflet_documents
  add column if not exists region_key text;

create index if not exists leaflet_documents_region_lookup_idx
  on public.leaflet_documents (retailer_id, region_key, valid_from, valid_to)
  where region_key is not null;

comment on column public.leaflet_documents.region_key is
  'Optional retailer-specific regional/store scope key. Null means national/default scope.';

notify pgrst, 'reload schema';
