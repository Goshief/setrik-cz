-- Recovery catalog for the empty Setrik Clean project (hghbllmoecgjltzyfljk).
-- Idempotent for the recovery seed keys. Does not restore the original
-- production rows from qeemacnpokbklmmyidet.

begin;

grant select on public.leaflet_documents to anon, authenticated;
drop policy if exists leaflet_documents_public_read on public.leaflet_documents;
create policy leaflet_documents_public_read on public.leaflet_documents
  for select to anon, authenticated
  using (
    valid_from is not null
    and valid_to is not null
    and current_date between valid_from and valid_to
  );

create or replace function public.get_active_leaflet_documents()
returns setof public.leaflet_documents
language sql
stable
security definer
set search_path = public
as $$
  select d
  from public.leaflet_documents d
  where d.valid_from is not null
    and d.valid_to is not null
    and current_date between d.valid_from and d.valid_to
    and coalesce(d.processing_status, 'completed')
      not in ('failed', 'error', 'rejected', 'cancelled')
$$;

revoke all on function public.get_active_leaflet_documents() from public;
grant execute on function public.get_active_leaflet_documents() to anon, authenticated;

insert into public.store_branches (
  retailer_id, external_id, branch_name, address_line, city, postal_code,
  latitude, longitude, is_active
) values
  ('lidl', 'lidl-vyskov-brnenska-471-11', 'Lidl Vyškov', 'Brněnská 471/11', 'Vyškov', '68201', 49.2741700, 16.9919900, true),
  ('kaufland', 'kaufland-vyskov-5210', 'Kaufland Vyškov', 'Cukrovarská 492/4', 'Vyškov', '68201', 49.2746053, 16.9946100, true),
  ('albert', 'albert-vyskov-u-jandovky', 'Albert Hypermarket Vyškov, U Jandovky', 'U Jandovky 2', 'Vyškov', '68201', 49.2741636, 16.9894639, true),
  ('albert', 'albert-vyskov-na-hranickach', 'Albert Supermarket Vyškov, Na Hraničkách', 'Na Hraničkách 589/34', 'Vyškov', '68201', 49.2817000, 16.9861000, true)
on conflict (retailer_id, external_id) do update set
  branch_name = excluded.branch_name,
  address_line = excluded.address_line,
  city = excluded.city,
  postal_code = excluded.postal_code,
  latitude = excluded.latitude,
  longitude = excluded.longitude,
  is_active = true,
  updated_at = now();

insert into public.leaflet_documents (
  id, retailer_id, storage_bucket, storage_path, filename, internal_leaflet_key,
  valid_from, valid_to, page_count, processing_status
) values
  ('c0ffeeee-0001-4000-8000-000000000001', 'lidl', 'leaflet-intake', 'recovery/lidl-2026-09-15.pdf', 'lidl-akcni-letak.pdf', 'recovery-lidl-2026-09-15', '2026-09-15', '2026-10-12', 8, 'completed'),
  ('c0ffeeee-0002-4000-8000-000000000002', 'kaufland', 'leaflet-intake', 'recovery/kaufland-2026-09-15.pdf', 'kaufland-akcni-letak.pdf', 'recovery-kaufland-2026-09-15', '2026-09-15', '2026-10-12', 8, 'completed'),
  ('c0ffeeee-0003-4000-8000-000000000003', 'albert', 'leaflet-intake', 'recovery/albert-2026-09-15.pdf', 'albert-akcni-letak.pdf', 'recovery-albert-2026-09-15', '2026-09-15', '2026-10-12', 8, 'completed'),
  ('c0ffeeee-0004-4000-8000-000000000004', 'billa', 'leaflet-intake', 'recovery/billa-2026-09-15.pdf', 'billa-akcni-letak.pdf', 'recovery-billa-2026-09-15', '2026-09-15', '2026-10-12', 8, 'completed'),
  ('c0ffeeee-0005-4000-8000-000000000005', 'penny', 'leaflet-intake', 'recovery/penny-2026-09-15.pdf', 'penny-akcni-letak.pdf', 'recovery-penny-2026-09-15', '2026-09-15', '2026-10-12', 8, 'completed'),
  ('c0ffeeee-0006-4000-8000-000000000006', 'tesco', 'leaflet-intake', 'recovery/tesco-2026-09-15.pdf', 'tesco-akcni-letak.pdf', 'recovery-tesco-2026-09-15', '2026-09-15', '2026-10-12', 8, 'completed')
on conflict (internal_leaflet_key) do update set
  valid_from = excluded.valid_from,
  valid_to = excluded.valid_to,
  processing_status = 'completed',
  updated_at = now();

commit;
