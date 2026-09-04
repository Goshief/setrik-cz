-- Bod 9 reality hardening: pouze silné taxonomické rozpory, ne legitimní aliasy.
create or replace function public.refresh_product_normalization_profile(p_product_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  p public.products%rowtype;
  qv numeric;
  qu text;
  issues jsonb := '[]'::jsonb;
  conf numeric := 0;
  group_prefix text;
  category_key text;
  strong_category_mismatch boolean := false;
begin
  select * into p from public.products where id = p_product_id;
  if not found then return; end if;

  select normalized_value, normalized_unit into qv, qu
  from public.normalize_match_quantity(p.quantity_value, p.quantity_unit);

  category_key := public.normalize_match_text(p.category);
  if public.normalize_match_text(p.normalized_name) is not null then conf := conf + 0.40; end if;
  if public.normalize_match_text(p.brand) is not null then conf := conf + 0.15; else issues := issues || '"missing_brand"'::jsonb; end if;
  if category_key is not null then conf := conf + 0.15; else issues := issues || '"missing_category"'::jsonb; end if;
  if public.normalize_match_text(p.subcategory) is not null then conf := conf + 0.10; else issues := issues || '"missing_subcategory"'::jsonb; end if;
  if qv is not null and qu is not null then conf := conf + 0.20; else issues := issues || '"missing_or_unknown_quantity"'::jsonb; end if;

  group_prefix := split_part(coalesce(p.comparable_group_key, ''), '|', 1);
  strong_category_mismatch := case group_prefix
    when 'pecivo' then category_key is not null and category_key not like '%pecivo%'
    when 'mlecne' then category_key is not null and category_key not like 'mlecne%'
    when 'maso' then category_key is not null and category_key not like '%maso%'
    when 'ovoce' then category_key is not null and category_key not like 'ovoce%'
    when 'zelenina' then category_key is not null and category_key not like '%zelenina%'
    when 'sladkosti' then category_key is not null and category_key not in ('sladkosti','cukrovinky')
    when 'drogerie' then category_key is not null and category_key not like 'drogerie%'
    else false
  end;

  if strong_category_mismatch then
    issues := issues || '"comparison_group_category_mismatch"'::jsonb;
    conf := greatest(0, conf - 0.20);
  end if;

  insert into public.product_normalization_profiles(
    product_id,name_key,brand_key,category_key,subcategory_key,quantity_value,quantity_unit,variant_key,confidence,issues,normalization_version,updated_at
  ) values (
    p.id,
    coalesce(public.normalize_match_text(p.normalized_name), public.normalize_match_text(p.name), p.id::text),
    public.normalize_match_text(p.brand), category_key, public.normalize_match_text(p.subcategory),
    qv,qu,public.normalize_match_text(p.variant),least(1,conf),issues,'20260904-v1',now()
  )
  on conflict (product_id) do update set
    name_key=excluded.name_key, brand_key=excluded.brand_key, category_key=excluded.category_key,
    subcategory_key=excluded.subcategory_key, quantity_value=excluded.quantity_value, quantity_unit=excluded.quantity_unit,
    variant_key=excluded.variant_key, confidence=excluded.confidence, issues=excluded.issues,
    normalization_version=excluded.normalization_version, updated_at=excluded.updated_at;
end;
$$;

do $$ declare r record; begin
  for r in select id from public.products loop
    perform public.refresh_product_normalization_profile(r.id);
  end loop;
end $$;
