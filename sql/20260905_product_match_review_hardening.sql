-- Bod 11 hardening: human review must survive automatic offer identity triggers
-- and the queue must never close unless the reviewed decision is really applied.

create or replace function public.assign_offer_store_product_id()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  matched_store_product_id uuid;
  explicit_same_store_assignment boolean := false;
begin
  -- On UPDATE, changing store_product_id itself is an explicit identity decision.
  -- Preserve it whenever the selected retailer product is active and belongs to
  -- the offer's current store. This covers both a newly-created human-review row
  -- and an already-existing store_product deliberately selected by an admin.
  if tg_op = 'UPDATE'
     and new.store_product_id is distinct from old.store_product_id
     and new.store_product_id is not null then
    select exists(
      select 1
      from public.store_products sp
      where sp.id = new.store_product_id
        and sp.store_id = new.store_id
        and sp.is_active = true
    ) into explicit_same_store_assignment;

    if explicit_same_store_assignment then
      return new;
    end if;
  end if;

  matched_store_product_id := null;

  if coalesce(btrim(new.store_id), '') <> ''
     and coalesce(btrim(new.product_family_key), '') <> '' then
    select sp.id
      into matched_store_product_id
    from public.store_products sp
    where sp.store_product_key = new.store_id || ':' || new.product_family_key
      and sp.is_active = true
    limit 1;
  end if;

  new.store_product_id := matched_store_product_id;
  return new;
end;
$$;

revoke all on function public.assign_offer_store_product_id() from public, anon, authenticated;
grant execute on function public.assign_offer_store_product_id() to service_role;

-- Return bigint offer IDs as text so the admin API never loses precision in JSON.
create or replace function public.get_product_match_review_context(p_offer_ids bigint[])
returns table(
  offer_id text,
  store_id text,
  extracted_name text,
  image_url text,
  product_family_key text,
  store_product_id uuid,
  product_id uuid,
  score numeric,
  margin numeric,
  decision_status text,
  reasons jsonb,
  candidates jsonb
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    o.id::text as offer_id,
    o.store_id::text,
    o.extracted_name,
    o.image_url,
    o.product_family_key,
    o.store_product_id,
    d.product_id,
    d.score,
    d.margin,
    d.status as decision_status,
    d.reasons,
    d.candidates
  from public.offers_raw o
  left join public.product_match_decisions d on d.offer_id = o.id
  where o.id = any(p_offer_ids);
$$;

revoke all on function public.get_product_match_review_context(bigint[]) from public, anon, authenticated;
grant execute on function public.get_product_match_review_context(bigint[]) to service_role;

create or replace function public.enforce_product_match_review_resolution()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  offer_id_bigint bigint;
  linkage_ok boolean := false;
  decision_ok boolean := false;
begin
  if new.feature <> 'product_matching'
     or new.status <> 'approved'
     or new.resolution_action is null then
    return new;
  end if;

  begin
    offer_id_bigint := new.entity_id::bigint;
  exception when others then
    raise exception 'invalid product matching review offer id: %', new.entity_id;
  end;

  if new.resolution_action in ('approve_candidate', 'select_product') then
    if new.resolved_product_id is null then
      raise exception 'resolved_product_id is required for %', new.resolution_action;
    end if;

    select exists(
      select 1
      from public.offers_raw o
      join public.store_products sp on sp.id = o.store_product_id
      where o.id = offer_id_bigint
        and sp.product_id = new.resolved_product_id
        and sp.store_id = o.store_id
        and sp.is_active = true
    ) into linkage_ok;

    select exists(
      select 1
      from public.product_match_decisions d
      where d.offer_id = offer_id_bigint
        and d.product_id = new.resolved_product_id
        and d.status = 'accepted'
        and d.method = 'human_review'
    ) into decision_ok;

    if not linkage_ok or not decision_ok then
      raise exception 'product review resolution was not applied for offer %', offer_id_bigint;
    end if;
  elsif new.resolution_action = 'reject_match' then
    select exists(
      select 1
      from public.product_match_decisions d
      where d.offer_id = offer_id_bigint
        and d.status = 'rejected'
        and d.method = 'human_review'
    ) into decision_ok;

    if not decision_ok then
      raise exception 'product review rejection was not recorded for offer %', offer_id_bigint;
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_product_match_review_resolution() from public, anon, authenticated;
grant execute on function public.enforce_product_match_review_resolution() to service_role;

drop trigger if exists confidence_review_queue_enforce_product_match_resolution
  on public.confidence_review_queue;
create trigger confidence_review_queue_enforce_product_match_resolution
before update of status, resolution_action, resolved_product_id
on public.confidence_review_queue
for each row
execute function public.enforce_product_match_review_resolution();

comment on function public.enforce_product_match_review_resolution() is
  'Bod 11 hardening: an admin review cannot close until offer linkage and audit decision agree.';
comment on function public.get_product_match_review_context(bigint[]) is
  'Bod 11: service-role review context with PostgreSQL bigint offer IDs returned losslessly as text.';
