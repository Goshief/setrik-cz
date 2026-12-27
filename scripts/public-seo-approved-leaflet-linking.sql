-- Reuse the existing product matcher for explicitly approved, unambiguous single-pack leaflet identities.
-- Does not change the reader, offer moderation, price, validity, or any existing offer linkage.
CREATE OR REPLACE FUNCTION public.sync_approved_leaflet_seo_products()
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $$
DECLARE r record; pid uuid; matches integer; key text; label text; base_name text; category_name text; qty numeric; unit text; linked integer:=0;
BEGIN
  IF NOT pg_catalog.pg_try_advisory_xact_lock(890231,2) THEN RETURN 0; END IF;
  FOR r IN
    SELECT DISTINCT ON(o.id) o.id,o.extracted_name,c.brand,c.pack_text,c.pack_unit,c.pack_unit_qty,c.leaflet_id,c.id candidate_id,coalesce(nullif(o.category_canonical,''),nullif(o.category,''),'Ostatní') category
    FROM public.leaflet_item_candidates c JOIN public.offers_raw o ON o.id=c.approved_offer_id
    CROSS JOIN LATERAL regexp_match(btrim(c.pack_text),'^([0-9]+([,.][0-9]+)?)[[:space:]]*(g|kg|ml|l|ks)$','i') m
    WHERE c.status='approved' AND o.leaflet_id=c.leaflet_id AND o.review_status='ok' AND o.store_product_id IS NULL AND o.source_type='leaflet'
      AND nullif(btrim(c.variant),'') IS NULL AND c.product_name=o.extracted_name AND c.pack_qty=1
      AND c.pack_unit_qty=replace(m[1],',','.')::numeric AND lower(c.pack_unit)=lower(m[3])
      AND o.pack_qty=c.pack_qty AND o.pack_unit_qty=c.pack_unit_qty AND lower(o.pack_unit)=lower(c.pack_unit)
      AND o.ean IS NULL AND o.source_external_id IS NULL AND c.pack_unit_qty>0
      AND NOT EXISTS (SELECT 1 FROM public.leaflet_item_candidates other WHERE other.approved_offer_id=o.id AND other.status='approved'
       AND (other.product_name IS DISTINCT FROM c.product_name OR other.pack_text IS DISTINCT FROM c.pack_text OR other.brand IS DISTINCT FROM c.brand OR other.variant IS DISTINCT FROM c.variant))
    ORDER BY o.id,c.id LIMIT 300
  LOOP
    base_name:=btrim(r.extracted_name);
    IF base_name='' OR length(base_name)>200 OR base_name ~* '(^|[[:space:]])(různé druhy|vybrané druhy|nebo)([[:space:]]|$)' THEN CONTINUE; END IF;
    IF nullif(btrim(r.brand),'') IS NOT NULL AND position(lower(btrim(r.brand)) in lower(base_name))=0 THEN
      base_name:=btrim(r.brand)||' '||base_name;
    END IF;
    label:=CASE WHEN right(lower(base_name),length(btrim(r.pack_text)))=lower(btrim(r.pack_text)) THEN base_name ELSE base_name||' '||btrim(r.pack_text) END;
    key:=trim(both '-' from regexp_replace(translate(lower(label),'áčďéěíňóřšťúůýž','acdeeinorstuuyz'),'[^a-z0-9]+','-','g'));
    IF key='' THEN CONTINUE; END IF;
    qty:=CASE lower(r.pack_unit) WHEN 'g' THEN r.pack_unit_qty/1000 WHEN 'ml' THEN r.pack_unit_qty/1000 ELSE r.pack_unit_qty END;
    unit:=CASE lower(r.pack_unit) WHEN 'g' THEN 'kg' WHEN 'ml' THEN 'l' ELSE lower(r.pack_unit) END;
    SELECT count(*),min(p.id::text)::uuid INTO matches,pid
      FROM public.products p WHERE p.is_active AND p.quantity_value=qty AND p.quantity_unit=unit AND coalesce(p.pack_count,1)=1
        AND (coalesce(btrim(lower(p.brand)),'')=coalesce(btrim(lower(r.brand)),'') OR (r.brand IS NULL AND p.brand IS NULL))
        AND (regexp_replace(lower(p.name),'[[:space:]-]','','g')=regexp_replace(lower(label),'[[:space:]-]','','g')
          OR regexp_replace(lower(p.normalized_name),'[[:space:]-]','','g')=regexp_replace(lower(base_name),'[[:space:]-]','','g'));
    IF matches>1 THEN CONTINUE; END IF;
    IF matches=0 THEN
      IF EXISTS(SELECT 1 FROM public.products p WHERE p.product_key=key OR regexp_replace(lower(p.name),'[[:space:]-]','','g')=regexp_replace(lower(label),'[[:space:]-]','','g')) THEN CONTINUE; END IF;
      category_name:=r.category;
      INSERT INTO public.products(product_key,name,normalized_name,brand,category,quantity_value,quantity_unit,pack_count,metadata)
      VALUES(key,label,lower(base_name),nullif(btrim(r.brand),''),category_name,qty,unit,1,jsonb_build_object('source','approved_leaflet_exact_pack','offer_id',r.id,'candidate_id',r.candidate_id,'leaflet_id',r.leaflet_id,'pack_text',r.pack_text))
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
SELECT cron.schedule('setrik-public-seo-library','*/30 * * * *','SELECT public.sync_approved_leaflet_seo_products()');
