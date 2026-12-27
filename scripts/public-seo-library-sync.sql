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
      ELSE coalesce(nullif(btrim(regexp_replace(unbranded,'[[:space:]]+[0-9]+([,.][0-9]+)?[[:space:]]*(kg|g|ml|l|ks)[[:space:]]*$','','i')),''),name) END family_name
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
-- Actual names and packaging from public catalog pages and the owner's supplied Košík listing.
-- Identity only. No prices, images, fake EANs, or inferred equivalence between differently named packs.
WITH source(product_key,name,normalized_name,brand,quantity_value,quantity_unit,metadata) AS (VALUES
('hellmanns-tatarska-omacka-405-ml','Hellmann''s Tatarská omáčka 405 ml','hellmann''s tatarská omáčka 405 ml','Hellmann''s',405,'ml','{"source":"external_catalog_identity","catalog_sources":["rohlik","kosik"],"verified_urls":["https://www.rohlik.cz/1296637-hellmann-s-tatarska-omacka","https://www.kosik.cz/b537-hellmann-s"],"owner_supplied":false,"price_imported":false}'::jsonb),
('hellmanns-tatarska-omacka-210-ml','Hellmann''s Tatarská omáčka 210 ml','hellmann''s tatarská omáčka 210 ml','Hellmann''s',210,'ml','{"source":"external_catalog_identity","catalog_sources":["rohlik","kosik"],"verified_urls":["https://www.rohlik.cz/c300105059-tatarske-omacky","https://www.kosik.cz/c899-majonezy-tatarky-a-dresingy","https://www.kosik.cz/b537-hellmann-s"],"owner_supplied":false,"price_imported":false}'::jsonb),
('hellmanns-tatarska-omacka-625-ml','Hellmann''s Tatarská omáčka 625 ml','hellmann''s tatarská omáčka 625 ml','Hellmann''s',625,'ml','{"source":"external_catalog_identity","catalog_sources":["rohlik","kosik"],"verified_urls":["https://www.rohlik.cz/c300105059-tatarske-omacky","https://www.kosik.cz/c899-majonezy-tatarky-a-dresingy","https://www.kosik.cz/b537-hellmann-s"],"owner_supplied":false,"price_imported":false}'::jsonb),
('hellmanns-tatarska-omacka-250-ml','Hellmann''s Tatarská omáčka 250 ml','hellmann''s tatarská omáčka 250 ml','Hellmann''s',250,'ml','{"source":"external_catalog_identity","catalog_sources":["rohlik"],"verified_urls":["https://www.rohlik.cz/c300105059-tatarske-omacky"],"owner_supplied":false,"price_imported":false}'::jsonb),
('hellmanns-tatarska-omacka-500-ml','Hellmann''s Tatarská omáčka 500 ml','hellmann''s tatarská omáčka 500 ml','Hellmann''s',500,'ml','{"source":"external_catalog_identity","catalog_sources":["rohlik"],"verified_urls":["https://www.rohlik.cz/c300105059-tatarske-omacky"],"owner_supplied":false,"price_imported":false}'::jsonb),
('hellmanns-tatarska-omacka-porce-30-ml','Hellmann''s Tatarská omáčka porce 30 ml','hellmann''s tatarská omáčka porce 30 ml','Hellmann''s',30,'ml','{"source":"external_catalog_identity","catalog_sources":["kosik"],"verified_urls":["https://www.kosik.cz/c899-majonezy-tatarky-a-dresingy"],"owner_supplied":false,"price_imported":false}'::jsonb),
('agricol-tatarska-omacka-100-ml','Agricol Tatarská omáčka 100 ml','agricol tatarská omáčka 100 ml','Agricol',100,'ml','{"source":"external_catalog_identity","catalog_sources":["kosik"],"verified_urls":["https://www.kosik.cz/p19327-agricol-tatarska-omacka"],"owner_supplied":false,"price_imported":false}'::jsonb),
('agricol-tatarska-omacka-230-ml','Agricol Tatarská omáčka 230 ml','agricol tatarská omáčka 230 ml','Agricol',230,'ml','{"source":"external_catalog_identity","catalog_sources":["rohlik"],"verified_urls":["https://www.rohlik.cz/1473741-agricol-tartar-sauce"],"owner_supplied":false,"price_imported":false}'::jsonb),
('agricol-tatarska-omacka-240-g','Agricol Tatarská omáčka 240 g','agricol tatarská omáčka 240 g','Agricol',240,'g','{"source":"external_catalog_identity","catalog_sources":["rohlik"],"verified_urls":["https://www.rohlik.cz/c300105059-tatarske-omacky"],"owner_supplied":false,"price_imported":false}'::jsonb),
('vitana-poctiva-tatarska-omacka-500-ml','Vitana Poctivá Tatarská omáčka 500 ml','vitana poctivá tatarská omáčka 500 ml','Vitana',500,'ml','{"source":"external_catalog_identity","catalog_sources":["kosik"],"verified_urls":["https://www.kosik.cz/c899-majonezy-tatarky-a-dresingy"],"owner_supplied":false,"price_imported":false}'::jsonb),
('vitana-poctiva-tatarska-omacka-225-ml','Vitana Poctivá Tatarská omáčka 225 ml','vitana poctivá tatarská omáčka 225 ml','Vitana',225,'ml','{"source":"external_catalog_identity","catalog_sources":["kosik"],"verified_urls":["https://www.kosik.cz/c899-majonezy-tatarky-a-dresingy"],"owner_supplied":false,"price_imported":false}'::jsonb),
('vitana-poctiva-tatarska-omacka-90-ml','Vitana Poctivá Tatarská omáčka 90 ml','vitana poctivá tatarská omáčka 90 ml','Vitana',90,'ml','{"source":"external_catalog_identity","catalog_sources":["kosik"],"verified_urls":["https://www.kosik.cz/c899-majonezy-tatarky-a-dresingy"],"owner_supplied":false,"price_imported":false}'::jsonb),
('vitana-tatarka-235-g','Vitana Tatarka 235 g','vitana tatarka 235 g','Vitana',235,'g','{"source":"external_catalog_identity","catalog_sources":["rohlik"],"verified_urls":["https://www.rohlik.cz/c300105059-tatarske-omacky"],"owner_supplied":false,"price_imported":false}'::jsonb),
('spak-tatarska-omacka-v-sacku-100-ml','Spak Tatarská omáčka v sáčku 100 ml','spak tatarská omáčka v sáčku 100 ml','Spak',100,'ml','{"source":"external_catalog_identity","catalog_sources":["kosik"],"verified_urls":["https://www.kosik.cz/c899-majonezy-tatarky-a-dresingy"],"owner_supplied":false,"price_imported":false}'::jsonb),
('spak-tatarska-omacka-500-ml','Spak Tatarská omáčka 500 ml','spak tatarská omáčka 500 ml','Spak',500,'ml','{"source":"external_catalog_identity","catalog_sources":["rohlik","kosik"],"verified_urls":["https://www.rohlik.cz/c300105059-tatarske-omacky","https://www.kosik.cz/c899-majonezy-tatarky-a-dresingy"],"owner_supplied":false,"price_imported":false}'::jsonb),
('spak-tatarska-omacka-vegan-250-ml','Spak Tatarská omáčka vegan 250 ml','spak tatarská omáčka vegan 250 ml','Spak',250,'ml','{"source":"external_catalog_identity","catalog_sources":["rohlik","kosik"],"verified_urls":["https://www.rohlik.cz/c300105059-tatarske-omacky","https://www.kosik.cz/c899-majonezy-tatarky-a-dresingy"],"owner_supplied":false,"price_imported":false}'::jsonb),
('fine-life-tatarska-omacka-340-g','Fine Life Tatarská omáčka 340 g','fine life tatarská omáčka 340 g','Fine Life',340,'g','{"source":"external_catalog_identity","catalog_sources":["kosik"],"verified_urls":["https://www.kosik.cz/p385104-fine-life-tatarska-omacka"],"owner_supplied":false,"price_imported":false}'::jsonb),
('fine-life-tatarska-omacka-xxl-500-g','Fine Life Tatarská omáčka XXL 500 g','fine life tatarská omáčka xxl 500 g','Fine Life',500,'g','{"source":"external_catalog_identity","catalog_sources":["kosik"],"verified_urls":[],"owner_supplied":true,"price_imported":false}'::jsonb),
('metro-chef-tatarska-omacka-1-kg','Metro Chef Tatarská omáčka 1 kg','metro chef tatarská omáčka 1 kg','Metro Chef',1,'kg','{"source":"external_catalog_identity","catalog_sources":["kosik"],"verified_urls":[],"owner_supplied":true,"price_imported":false}'::jsonb),
('aro-tatarska-omacka-250-ml','ARO Tatarská omáčka 250 ml','aro tatarská omáčka 250 ml','ARO',250,'ml','{"source":"external_catalog_identity","catalog_sources":["kosik"],"verified_urls":[],"owner_supplied":true,"price_imported":false}'::jsonb),
('hellmanns-tatarska-omacka-855-ml','Hellmann''s Tatarská omáčka 855 ml','hellmann''s tatarská omáčka 855 ml','Hellmann''s',855,'ml','{"source":"external_catalog_identity","catalog_sources":["kosik"],"verified_urls":[],"owner_supplied":true,"price_imported":false}'::jsonb),
('spak-tatarska-omacka-porce-50-30-g-1-5-kg','Spak Tatarská omáčka porce 50×30 g 1,5 kg','spak tatarská omáčka porce 50×30 g 1,5 kg','Spak',1.5,'kg','{"source":"external_catalog_identity","catalog_sources":["kosik"],"verified_urls":[],"owner_supplied":true,"price_imported":false}'::jsonb),
('aro-tatarska-omacka-porce-20-2-50-ml-2-l','ARO Tatarská omáčka porce 20×(2×50 ml) 2 l','aro tatarská omáčka porce 20×(2×50 ml) 2 l','ARO',2,'l','{"source":"external_catalog_identity","catalog_sources":["kosik"],"verified_urls":[],"owner_supplied":true,"price_imported":false}'::jsonb),
('hellmanns-tatarska-omacka-porce-80-50-ml-4-l','Hellmann''s Tatarská omáčka porce 80×50 ml 4 l','hellmann''s tatarská omáčka porce 80×50 ml 4 l','Hellmann''s',4,'l','{"source":"external_catalog_identity","catalog_sources":["kosik"],"verified_urls":[],"owner_supplied":true,"price_imported":false}'::jsonb),
('metro-chef-tatarska-omacka-porce-100-20-ml-2-kg','Metro Chef Tatarská omáčka porce 100×20 ml 2 kg','metro chef tatarská omáčka porce 100×20 ml 2 kg','Metro Chef',2,'kg','{"source":"external_catalog_identity","catalog_sources":["kosik"],"verified_urls":[],"owner_supplied":true,"price_imported":false}'::jsonb)
)
INSERT INTO public.products(product_key,name,normalized_name,brand,quantity_value,quantity_unit,category,product_family_key,metadata)
SELECT product_key,name,normalized_name,brand,CASE quantity_unit WHEN 'g' THEN quantity_value/1000 WHEN 'ml' THEN quantity_value/1000 ELSE quantity_value END,CASE quantity_unit WHEN 'g' THEN 'kg' WHEN 'ml' THEN 'l' ELSE quantity_unit END,'Potraviny','tatarska-omacka',metadata FROM source s
WHERE NOT EXISTS (SELECT 1 FROM public.products p WHERE regexp_replace(lower(p.name),'[[:space:]''-]','','g')=regexp_replace(lower(s.name),'[[:space:]''-]','','g')) ON CONFLICT (product_key) DO NOTHING;

SELECT public.refresh_public_seo_library();
SELECT cron.schedule('setrik-public-seo-library','*/30 * * * *','SELECT public.refresh_public_seo_library()');
