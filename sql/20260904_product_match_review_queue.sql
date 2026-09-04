-- Bod 11: administracni review queue pro nejiste product matching pripady.
-- Matcher z Bodu 10 uz frontu plni; tady pridavame auditovatelne lidske rozhodnuti
-- a jednu transakcni funkci, ktera umi match potvrdit/prepnout nebo odmitnout.

alter table public.confidence_review_queue
  add column if not exists resolution_action text,
  add column if not exists resolved_product_id uuid references public.products(id) on delete set null,
  add column if not exists resolved_by text;

alter table public.confidence_review_queue
  drop constraint if exists confidence_review_queue_resolution_action_check;
alter table public.confidence_review_queue
  add constraint confidence_review_queue_resolution_action_check
  check (
    resolution_action is null
    or resolution_action in ('approve_candidate','select_product','reject_match')
  );

create index if not exists confidence_review_queue_product_matching_open_idx
  on public.confidence_review_queue(created_at desc)
  where status='open' and feature='product_matching';

create or replace function public.resolve_product_match_review(
  p_offer_id bigint,
  p_action text,
  p_product_id uuid default null,
  p_note text default null,
  p_reviewer text default null
)
returns jsonb
language plpgsql
security invoker
set search_path=public
as $$
declare
  o public.offers_raw%rowtype;
  selected_product public.products%rowtype;
  selected_store_product uuid;
  queue_exists boolean;
  action_normalized text:=lower(trim(coalesce(p_action,'')));
begin
  if action_normalized not in ('approve_candidate','select_product','reject_match') then
    raise exception 'unsupported review action: %', p_action;
  end if;

  select * into o from public.offers_raw where id=p_offer_id for update;
  if not found then
    raise exception 'offer % not found',p_offer_id;
  end if;

  select exists(
    select 1
    from public.confidence_review_queue q
    where q.entity_type='offer'
      and q.entity_id=p_offer_id::text
      and q.feature='product_matching'
      and q.status='open'
  ) into queue_exists;

  if not queue_exists then
    raise exception 'open product matching review for offer % not found',p_offer_id;
  end if;

  if action_normalized in ('approve_candidate','select_product') then
    if p_product_id is null then
      raise exception 'product_id is required for action %',action_normalized;
    end if;

    select * into selected_product
    from public.products
    where id=p_product_id and is_active=true;
    if not found then
      raise exception 'active product % not found',p_product_id;
    end if;

    select sp.id into selected_store_product
    from public.store_products sp
    where sp.store_id=o.store_id
      and sp.product_id=p_product_id
      and sp.is_active=true
    order by sp.last_seen_at desc nulls last,sp.created_at desc
    limit 1;

    if selected_store_product is null then
      insert into public.store_products(
        product_id,store_id,store_product_key,external_name,normalized_external_name,
        source_image_url,metadata,is_active,first_seen_at,last_seen_at
      )
      values(
        p_product_id,
        o.store_id,
        o.store_id||':human-review-product:'||p_product_id::text,
        coalesce(o.extracted_name,selected_product.name),
        coalesce(nullif(o.normalized_name_canonical,''),selected_product.normalized_name),
        o.image_url,
        jsonb_build_object(
          'created_by','product_match_review',
          'source_offer_id',o.id,
          'reviewer',p_reviewer
        ),
        true,now(),now()
      )
      on conflict(store_product_key) do update
        set last_seen_at=now(),is_active=true
      returning id into selected_store_product;
    end if;

    update public.offers_raw
    set store_product_id=selected_store_product
    where id=p_offer_id;

    insert into public.product_match_decisions(
      offer_id,product_id,store_product_id,method,score,margin,status,reasons,
      candidates,matcher_version,decided_at,applied_at
    )
    values(
      p_offer_id,p_product_id,selected_store_product,'human_review',1,1,'accepted',
      jsonb_build_array('human_review',action_normalized),
      '[]'::jsonb,'20260904-v1+human-review',now(),now()
    )
    on conflict(offer_id) do update set
      product_id=excluded.product_id,
      store_product_id=excluded.store_product_id,
      method=excluded.method,
      score=excluded.score,
      margin=excluded.margin,
      status=excluded.status,
      reasons=excluded.reasons,
      matcher_version=excluded.matcher_version,
      decided_at=excluded.decided_at,
      applied_at=excluded.applied_at;

    update public.confidence_review_queue
    set status='approved',
        resolved_at=now(),
        resolution_note=coalesce(nullif(trim(p_note),''),'Canonical product potvrzen administratorem.'),
        resolution_action=action_normalized,
        resolved_product_id=p_product_id,
        resolved_by=nullif(trim(p_reviewer),'')
    where entity_type='offer'
      and entity_id=p_offer_id::text
      and feature='product_matching'
      and status='open';

    return jsonb_build_object(
      'ok',true,
      'offer_id',p_offer_id,
      'action',action_normalized,
      'product_id',p_product_id,
      'store_product_id',selected_store_product,
      'status','accepted'
    );
  end if;

  update public.product_match_decisions
  set method='human_review',
      status='rejected',
      reasons=jsonb_build_array('human_review','reject_match'),
      matcher_version='20260904-v1+human-review',
      decided_at=now(),
      applied_at=null
  where offer_id=p_offer_id;

  update public.confidence_review_queue
  set status='approved',
      resolved_at=now(),
      resolution_note=coalesce(nullif(trim(p_note),''),'Navrzeny canonical match odmitnut administratorem.'),
      resolution_action='reject_match',
      resolved_product_id=null,
      resolved_by=nullif(trim(p_reviewer),'')
  where entity_type='offer'
    and entity_id=p_offer_id::text
    and feature='product_matching'
    and status='open';

  return jsonb_build_object(
    'ok',true,
    'offer_id',p_offer_id,
    'action','reject_match',
    'status','rejected'
  );
end;
$$;

revoke all on function public.resolve_product_match_review(bigint,text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.resolve_product_match_review(bigint,text,uuid,text,text) to service_role;

comment on function public.resolve_product_match_review(bigint,text,uuid,text,text) is
  'Bod 11: transakcni admin resolution pro product_matching review queue; service-role only.';