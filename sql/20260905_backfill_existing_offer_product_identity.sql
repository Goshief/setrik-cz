-- Bod 12: conservative reconciliation of existing offer -> store_product -> product identity.
-- This migration never invents product identity and never applies review/no_match decisions.

create or replace function public.backfill_existing_offer_product_identity()
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_offer_links integer := 0;
  v_snapshot_links integer := 0;
begin
  -- Only restore an offer link when an ACCEPTED decision points at an active
  -- store_product for the same retailer AND the legacy automatic trigger would
  -- independently resolve to exactly that same store_product. This makes the
  -- reconciliation safe even before Bod 11 human-review trigger hardening lands.
  with safe_links as (
    select o.id as offer_id, d.store_product_id
    from public.offers_raw o
    join public.product_match_decisions d
      on d.offer_id = o.id
     and d.status = 'accepted'
     and d.applied_at is not null
     and d.store_product_id is not null
    join public.store_products sp
      on sp.id = d.store_product_id
     and sp.product_id = d.product_id
     and sp.store_id = o.store_id
     and sp.is_active = true
    where o.store_product_id is null
      and coalesce(btrim(o.product_family_key), '') <> ''
      and sp.store_product_key = o.store_id || ':' || o.product_family_key
  )
  update public.offers_raw o
  set store_product_id = s.store_product_id
  from safe_links s
  where o.id = s.offer_id
    and o.store_product_id is null;

  get diagnostics v_offer_links = row_count;

  -- Price history inherits only the currently applied exact offer identity.
  -- Existing correct rows are untouched; ambiguous offers remain NULL.
  update public.offer_price_snapshots snap
  set store_product_id = o.store_product_id,
      product_id = sp.product_id
  from public.offers_raw o
  join public.store_products sp
    on sp.id = o.store_product_id
   and sp.store_id = o.store_id
   and sp.is_active = true
  where snap.offers_raw_id = o.id
    and o.store_product_id is not null
    and (
      snap.store_product_id is distinct from o.store_product_id
      or snap.product_id is distinct from sp.product_id
    );

  get diagnostics v_snapshot_links = row_count;

  return jsonb_build_object(
    'offer_links_updated', v_offer_links,
    'snapshot_links_updated', v_snapshot_links
  );
end;
$$;

revoke all on function public.backfill_existing_offer_product_identity() from public, anon, authenticated;
grant execute on function public.backfill_existing_offer_product_identity() to service_role;

create or replace function public.audit_existing_offer_product_identity()
returns table(metric text, value bigint)
language sql
stable
security invoker
set search_path = public
as $$
  select 'offers_total', count(*)::bigint from public.offers_raw
  union all
  select 'offers_linked_store_product', count(*)::bigint
    from public.offers_raw where store_product_id is not null
  union all
  select 'offers_unlinked', count(*)::bigint
    from public.offers_raw where store_product_id is null
  union all
  select 'accepted_decisions', count(*)::bigint
    from public.product_match_decisions where status = 'accepted'
  union all
  select 'review_decisions', count(*)::bigint
    from public.product_match_decisions where status = 'review'
  union all
  select 'no_match_decisions', count(*)::bigint
    from public.product_match_decisions where status = 'no_match'
  union all
  select 'offer_orphan_store_product', count(*)::bigint
    from public.offers_raw o
    left join public.store_products sp on sp.id = o.store_product_id
    where o.store_product_id is not null and sp.id is null
  union all
  select 'offer_wrong_store', count(*)::bigint
    from public.offers_raw o
    join public.store_products sp on sp.id = o.store_product_id
    where sp.store_id <> o.store_id
  union all
  select 'accepted_decision_identity_mismatch', count(*)::bigint
    from public.product_match_decisions d
    join public.offers_raw o on o.id = d.offer_id
    left join public.store_products sp on sp.id = o.store_product_id
    where d.status = 'accepted'
      and d.applied_at is not null
      and (
        o.store_product_id is distinct from d.store_product_id
        or sp.product_id is distinct from d.product_id
      )
  union all
  select 'snapshot_identity_mismatch', count(*)::bigint
    from public.offer_price_snapshots snap
    join public.offers_raw o on o.id = snap.offers_raw_id
    left join public.store_products sp on sp.id = o.store_product_id
    where o.store_product_id is not null
      and (
        snap.store_product_id is distinct from o.store_product_id
        or snap.product_id is distinct from sp.product_id
      );
$$;

revoke all on function public.audit_existing_offer_product_identity() from public, anon, authenticated;
grant execute on function public.audit_existing_offer_product_identity() to service_role;

comment on function public.backfill_existing_offer_product_identity() is
  'Bod 12: idempotent, conservative reconciliation using only already-accepted exact identity.';
comment on function public.audit_existing_offer_product_identity() is
  'Bod 12: integrity/reality metrics for offer, store-product, canonical-product and price-history linkage.';

-- Apply the conservative reconciliation once during migration. Re-running the
-- function later is safe and should return zero updates once identity converges.
select public.backfill_existing_offer_product_identity();
