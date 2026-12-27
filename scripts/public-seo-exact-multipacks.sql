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
      ELSE coalesce(nullif(btrim(regexp_replace(CASE WHEN unbranded ~ '^[0-9]' THEN name ELSE unbranded END,'[[:space:]]+([0-9]+[[:space:]]*[x×][[:space:]]*)?[0-9]+([,.][0-9]+)?[[:space:]]*(kg|g|ml|l|ks)[[:space:]]*$','','i')),''),name) END family_name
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
-- Reuse the existing product matcher for explicitly approved, unambiguous single-pack leaflet identities.
-- Does not change the reader, offer moderation, price, validity, or any existing offer linkage.
CREATE OR REPLACE FUNCTION public.sync_approved_leaflet_seo_products()
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $$
DECLARE r record; pid uuid; matches integer; key text; label text; base_name text; category_name text; qty numeric; unit text; per_unit numeric; linked integer:=0;
BEGIN
  IF NOT pg_catalog.pg_try_advisory_xact_lock(890231,2) THEN RETURN 0; END IF;
  FOR r IN
    SELECT DISTINCT ON(o.id) o.id,o.extracted_name,c.brand,c.pack_text,c.pack_unit,c.pack_unit_qty,c.pack_qty,c.leaflet_id,c.id candidate_id,coalesce(nullif(o.category_canonical,''),nullif(o.category,''),'Ostatní') category
    FROM public.leaflet_item_candidates c JOIN public.offers_raw o ON o.id=c.approved_offer_id
    CROSS JOIN LATERAL regexp_match(btrim(c.pack_text),'^(([0-9]+)[[:space:]]*[x×][[:space:]]*)?([0-9]+([,.][0-9]+)?)[[:space:]]*(g|kg|ml|l|ks)$','i') m
    WHERE c.status='approved' AND o.leaflet_id=c.leaflet_id AND o.review_status='ok' AND o.store_product_id IS NULL AND o.source_type='leaflet'
      AND nullif(btrim(c.variant),'') IS NULL AND c.product_name=o.extracted_name AND c.pack_qty=coalesce(m[2]::numeric,1) AND c.pack_qty BETWEEN 1 AND 100 AND c.pack_qty=trunc(c.pack_qty)
      AND c.pack_unit_qty=replace(m[3],',','.')::numeric AND lower(c.pack_unit)=lower(m[5])
      AND o.pack_qty=c.pack_qty AND o.pack_unit_qty=c.pack_unit_qty AND lower(o.pack_unit)=lower(c.pack_unit)
      AND o.ean IS NULL AND o.source_external_id IS NULL AND c.pack_unit_qty>0
      AND NOT EXISTS (SELECT 1 FROM public.leaflet_item_candidates other WHERE other.approved_offer_id=o.id AND other.status='approved'
       AND (other.product_name IS DISTINCT FROM c.product_name OR other.pack_text IS DISTINCT FROM c.pack_text OR other.brand IS DISTINCT FROM c.brand OR other.variant IS DISTINCT FROM c.variant))
    ORDER BY o.id,c.id LIMIT 300
  LOOP
    base_name:=btrim(r.extracted_name);
    IF base_name='' OR length(base_name)>200 OR base_name ~* '(^|[[:space:]])(různé druhy|vybrané druhy|nebo)([[:space:]]|$)' OR base_name LIKE '%/%' THEN CONTINUE; END IF;
    IF nullif(btrim(r.brand),'') IS NOT NULL AND position(lower(btrim(r.brand)) in lower(base_name))=0 THEN
      base_name:=btrim(r.brand)||' '||base_name;
    END IF;
    label:=CASE WHEN right(lower(base_name),length(btrim(r.pack_text)))=lower(btrim(r.pack_text)) THEN base_name ELSE base_name||' '||btrim(r.pack_text) END;
    key:=trim(both '-' from regexp_replace(translate(lower(label),'áčďéěíňóřšťúůýž','acdeeinorstuuyz'),'[^a-z0-9]+','-','g'));
    IF key='' THEN CONTINUE; END IF;
    per_unit:=CASE lower(r.pack_unit) WHEN 'g' THEN r.pack_unit_qty/1000 WHEN 'ml' THEN r.pack_unit_qty/1000 ELSE r.pack_unit_qty END;
    qty:=per_unit*r.pack_qty;
    unit:=CASE lower(r.pack_unit) WHEN 'g' THEN 'kg' WHEN 'ml' THEN 'l' ELSE lower(r.pack_unit) END;
    SELECT count(*),min(p.id::text)::uuid INTO matches,pid
      FROM public.products p WHERE p.is_active AND p.quantity_value=qty AND p.quantity_unit=unit AND coalesce(p.pack_count,1)=r.pack_qty AND (r.pack_qty=1 OR (p.unit_quantity=per_unit AND p.unit_quantity_unit=unit))
        AND (coalesce(btrim(lower(p.brand)),'')=coalesce(btrim(lower(r.brand)),'') OR (r.brand IS NULL AND p.brand IS NULL))
        AND (regexp_replace(lower(p.name),'[[:space:]-]','','g')=regexp_replace(lower(label),'[[:space:]-]','','g')
          OR regexp_replace(lower(p.normalized_name),'[[:space:]-]','','g')=regexp_replace(lower(base_name),'[[:space:]-]','','g'));
    IF matches>1 THEN CONTINUE; END IF;
    IF matches=0 THEN
      IF EXISTS(SELECT 1 FROM public.products p WHERE p.product_key=key OR regexp_replace(lower(p.name),'[[:space:]-]','','g')=regexp_replace(lower(label),'[[:space:]-]','','g')) THEN CONTINUE; END IF;
      category_name:=r.category;
      INSERT INTO public.products(product_key,name,normalized_name,brand,category,quantity_value,quantity_unit,pack_count,unit_quantity,unit_quantity_unit,metadata)
      VALUES(key,label,lower(base_name),nullif(btrim(r.brand),''),category_name,qty,unit,r.pack_qty::integer,per_unit,unit,jsonb_build_object('source','approved_leaflet_exact_pack','offer_id',r.id,'candidate_id',r.candidate_id,'leaflet_id',r.leaflet_id,'pack_text',r.pack_text))
      ON CONFLICT DO NOTHING RETURNING id INTO pid;
      IF pid IS NULL THEN CONTINUE; END IF;
    END IF;
    -- The existing matcher is the single authority for creating store-product mappings.
    IF EXISTS(SELECT 1 FROM public.offers_raw WHERE id=r.id AND store_product_id IS NULL FOR UPDATE) THEN
      PERFORM public.apply_product_match_identity(r.id,pid,'verified_leaflet_identity');
      linked:=linked+1;
    END IF;
  END LOOP;
  PERFORM public.refresh_public_seo_library();
  RETURN linked;
END $$;
REVOKE ALL ON FUNCTION public.sync_approved_leaflet_seo_products() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sync_approved_leaflet_seo_products() TO service_role;

SELECT public.sync_approved_leaflet_seo_products();
