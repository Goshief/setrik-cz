create function app_private.evaluate_price_watches(changed_keys text[], owner_filter uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  inserted_count integer;
begin
  if coalesce(cardinality(changed_keys), 0) not between 1 and 50 then
    raise exception 'Supply 1 to 50 comparable product keys';
  end if;

  with locked as materialized (
    select w.* from public.price_watches w
    where w.product_key = any(changed_keys)
      and (owner_filter is null or w.user_id = owner_filter)
    order by w.id
    for update
  ), keys as (
    select distinct product_key from locked
  ), best as (
    select distinct on (k.product_key) k.product_key, o.id, prices.price
    from keys k
    join public.offers_visible o on o.comparable_group_key = k.product_key
    cross join lateral (select least(
      coalesce(nullif(o.price_corrected_total, 0), nullif(o.price_total, 0), nullif(o.price_standard, 0)),
      nullif(o.price_after_sale, 0)
    ) as price) prices
    where o.is_active_today and not coalesce(o.price_public_blocked, false)
      and o.price_anomaly_severity is distinct from 'critical'
      and prices.price > 0
    order by k.product_key, prices.price, o.id
  ), decisions as (
    select w.id, b.id as offer_id, b.price, w.target_price,
      b.price <= w.target_price as below,
      b.price <= w.target_price and
        (not w.last_below_target or w.last_evaluated_target is distinct from w.target_price) as alert
    from locked w join best b on b.product_key = w.product_key
  ), updated as (
    update public.price_watches w
    set last_below_target = d.below, last_evaluated_target = d.target_price,
      crossing_no = w.crossing_no + case when d.alert then 1 else 0 end
    from decisions d where w.id = d.id
    returning w.id, w.crossing_no, d.offer_id, d.price, d.target_price, d.alert
  )
  insert into public.price_watch_inbox(watch_id, crossing_no, offer_id, observed_price, target_price)
  select id, crossing_no, offer_id, price, target_price from updated where alert
  on conflict (watch_id, crossing_no) do nothing;

  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$$;

revoke execute on function app_private.evaluate_price_watches(text[], uuid) from public, anon, authenticated;

create or replace function public.evaluate_price_watches(changed_keys text[])
returns integer
language sql security definer set search_path = ''
as $$ select app_private.evaluate_price_watches(changed_keys, null::uuid); $$;

create or replace function public.save_price_watch(watch_product_key text, watch_target numeric)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  public_name text;
begin
  if owner_id is null then raise exception 'Sign in to save a price watch'; end if;
  if watch_target is null or watch_target <= 0 or watch_target > 9999999999.99
    or round(watch_target, 2) <> watch_target
    or coalesce(char_length(btrim(watch_product_key)), 0) not between 1 and 240 then
    raise exception 'Invalid watch target';
  end if;

  select left(o.extracted_name, 240) into public_name
  from public.offers_visible o
  where o.comparable_group_key = watch_product_key and o.is_active_today
    and not coalesce(o.price_public_blocked, false)
    and o.price_anomaly_severity is distinct from 'critical'
  order by o.id limit 1;
  if public_name is null then raise exception 'Active comparable offer required'; end if;

  perform pg_advisory_xact_lock(hashtextextended(owner_id::text, 162));
  if not exists(select 1 from public.price_watches w
                where w.user_id = owner_id and w.product_key = watch_product_key)
     and (select count(*) from public.price_watches w where w.user_id = owner_id) >= 20 then
    raise exception 'Maximum 20 price watches per account';
  end if;

  insert into public.price_watches(user_id, product_key, product_name, target_price)
  values(owner_id, watch_product_key, public_name, watch_target)
  on conflict (user_id, product_key) do update
    set product_name = excluded.product_name, target_price = excluded.target_price;

  perform app_private.evaluate_price_watches(array[watch_product_key], owner_id);
end;
$$;

