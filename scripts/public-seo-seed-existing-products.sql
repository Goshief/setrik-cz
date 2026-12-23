BEGIN;
INSERT INTO public.public_seo_snapshot(id,product,family,category,stores,approved)
SELECT p.id,jsonb_build_object('slug',p.product_key,'name',p.name),
jsonb_build_object('slug',p.product_family_key,'name',p.name),
jsonb_build_object('slug',trim(both '-' from regexp_replace(translate(lower(p.category),'áčďéěíňóřšťúůýž','acdeeinorstuuyz'),'[^a-z0-9]+','-','g')),'name',p.category),
'[]'::jsonb,false
FROM public.products p
WHERE p.is_active AND p.product_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND p.product_family_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND coalesce(trim(p.name),'')<>'' AND coalesce(trim(p.category),'')<>'' AND trim(both '-' from regexp_replace(translate(lower(p.category),'áčďéěíňóřšťúůýž','acdeeinorstuuyz'),'[^a-z0-9]+','-','g')) <> ''
ON CONFLICT DO NOTHING;
COMMIT;