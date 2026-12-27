-- SEO-only publication from the canonical catalog. No offer or price mutations.
-- Existing published URLs and approvals are immutable; expired offers do not remove a product.
CREATE OR REPLACE FUNCTION public.refresh_public_seo_library()
RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE changed integer;
BEGIN
  IF NOT pg_catalog.pg_try_advisory_xact_lock(890231, 1) THEN RETURN 0; END IF;
  WITH source AS (
    SELECT p.id,p.name,p.brand,coalesce(nullif(btrim(p.category),''),'Ostatní') category_name,
      coalesce(s.product->>'slug',trim(both '-' from regexp_replace(translate(lower(p.product_key),'áčďéěíňóřšťúůýž','acdeeinorstuuyz'),'[^a-z0-9]+','-','g'))) slug,
      coalesce(s.approved,false) approved,
      regexp_replace(translate(lower(p.name),'áčďéěíňóřšťúůýž','acdeeinorstuuyz'),'[^a-z0-9]','','g') fingerprint,
      p.created_at,
      CASE WHEN p.brand IS NOT NULL AND left(lower(p.name),length(p.brand)+1)=lower(p.brand)||' '
           THEN substr(p.name,length(p.brand)+2) ELSE p.name END unbranded
    FROM public.products p LEFT JOIN public.public_seo_snapshot s ON s.id=p.id
    WHERE (p.is_active OR coalesce(s.approved,false)) AND btrim(p.name)<>'' AND length(p.name)<=250
  ), ranked AS (
    SELECT *,row_number() over(partition by fingerprint order by approved desc,created_at,id) as rn
    FROM source WHERE slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND fingerprint<>''
  ), labels AS (
    SELECT *, CASE WHEN fingerprint LIKE '%tatarskaomacka%' OR fingerprint LIKE '%tatarka%' THEN 'Tatarská omáčka'
      ELSE coalesce(nullif(btrim(regexp_replace(CASE WHEN unbranded ~* '^[0-9]+([,.][0-9]+)?[[:space:]]*(kg|g|ml|l|ks)$' THEN name ELSE unbranded END,'[[:space:]]+[0-9]+([,.][0-9]+)?[[:space:]]*(kg|g|ml|l|ks)[[:space:]]*$','','i')),''),name) END family_name
    FROM ranked WHERE rn=1 AND NOT approved
  ), prepared AS (
    SELECT *, trim(both '-' from regexp_replace(translate(lower(category_name),'áčďéěíňóřšťúůýž','acdeeinorstuuyz'),'[^a-z0-9]+','-','g')) category_slug,
      trim(both '-' from regexp_replace(translate(lower(family_name),'áčďéěíňóřšťúůýž','acdeeinorstuuyz'),'[^a-z0-9]+','-','g')) family_slug
    FROM labels
  ), candidates AS (
    SELECT *,row_number() over(partition by slug order by created_at,id) slug_rank
    FROM prepared p WHERE category_slug<>'' AND family_slug<>'' AND NOT EXISTS
      (SELECT 1 FROM public.public_seo_snapshot s WHERE s.product->>'slug'=p.slug AND s.id<>p.id)
  ), category_labels AS (
    SELECT slug,coalesce(min(name) FILTER (WHERE published),min(name)) name FROM (
      SELECT category_slug slug,category_name name,false published FROM candidates
      UNION ALL SELECT category->>'slug',category->>'name',true FROM public.public_seo_snapshot WHERE approved
    ) l GROUP BY slug
  ), family_labels AS (
    SELECT slug,coalesce(min(name) FILTER (WHERE published),min(name)) name FROM (
      SELECT family_slug slug,family_name name,false published FROM candidates
      UNION ALL SELECT family->>'slug',family->>'name',true FROM public.public_seo_snapshot WHERE approved
    ) l GROUP BY slug
  ), store_labels AS (
    SELECT DISTINCT ON (v->>'slug') v->>'slug' slug,v->>'name' name
    FROM public.public_seo_snapshot s CROSS JOIN LATERAL jsonb_array_elements(s.stores) v
    WHERE s.approved ORDER BY v->>'slug',v->>'name'
  )
  INSERT INTO public.public_seo_snapshot(id,product,family,category,stores,approved)
  SELECT p.id,jsonb_build_object('slug',p.slug,'name',p.name),
    jsonb_build_object('slug',p.family_slug,'name',f.name),
    jsonb_build_object('slug',p.category_slug,'name',c.name),
    coalesce((SELECT jsonb_agg(jsonb_build_object('slug',x.store_id,'name',coalesce(sl.name,CASE x.store_id WHEN 'lidl' THEN 'Lidl' WHEN 'dm' THEN 'dm' WHEN 'rohlik' THEN 'Rohlík.cz' WHEN 'kosik' THEN 'Košík.cz' ELSE initcap(x.store_id) END)) ORDER BY x.store_id)
       FROM (SELECT DISTINCT sp.store_id FROM public.store_products sp WHERE sp.product_id=p.id AND sp.is_active AND sp.store_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$') x
       LEFT JOIN store_labels sl ON sl.slug=x.store_id),'[]'::jsonb),true
  FROM candidates p JOIN category_labels c ON c.slug=p.category_slug JOIN family_labels f ON f.slug=p.family_slug
  WHERE p.slug_rank=1
  ON CONFLICT (id) DO UPDATE SET product=excluded.product,family=excluded.family,category=excluded.category,stores=excluded.stores,approved=true
  WHERE NOT public_seo_snapshot.approved;
  GET DIAGNOSTICS changed = ROW_COUNT;
  RETURN changed;
END
$$;
REVOKE ALL ON FUNCTION public.refresh_public_seo_library() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_public_seo_library() TO service_role;
-- Repair only newly-created size-only group identities; never change product URLs.
UPDATE public.public_seo_snapshot SET family=CASE product->>'slug' WHEN 'coca-cola' THEN '{"slug":"coca-cola","name":"Coca Cola"}'::jsonb WHEN 'kofola' THEN '{"slug":"kofola","name":"Kofola"}'::jsonb WHEN 'pepsi-2-l' THEN '{"slug":"pepsi","name":"Pepsi"}'::jsonb END WHERE product->>'slug' IN ('coca-cola','kofola','pepsi-2-l') AND family->>'slug' ~ '^[0-9]+(-[0-9]+)?-(kg|g|ml|l|ks)$';
