-- Run in an isolated transaction. No fixture is persisted.
BEGIN;
DO $$
DECLARE n integer; before_slugs jsonb; fixture uuid;
BEGIN
  SELECT jsonb_object_agg(id::text,product->>'slug') INTO before_slugs FROM public.public_seo_snapshot WHERE approved;
  PERFORM public.refresh_public_seo_library();
  SELECT public.refresh_public_seo_library() INTO n;
  IF n<>0 THEN RAISE EXCEPTION 'SEO refresh must be idempotent'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_each_text(coalesce(before_slugs,'{}'::jsonb)) old
      LEFT JOIN public.public_seo_snapshot s ON s.id=old.key::uuid
      WHERE s.approved IS DISTINCT FROM true OR s.product->>'slug' IS DISTINCT FROM old.value)
  THEN RAISE EXCEPTION 'Published identities changed'; END IF;
  INSERT INTO public.products(product_key,name,normalized_name,category,metadata)
    VALUES ('seo-rollback-test-fixture-20261227','SEO rollback test fixture 20261227','seo rollback test fixture 20261227','Potraviny','{}')
    RETURNING id INTO fixture;
  PERFORM public.refresh_public_seo_library();
  IF NOT EXISTS (SELECT 1 FROM public.public_seo_snapshot WHERE id=fixture AND approved) THEN RAISE EXCEPTION 'New product not automatically registered'; END IF;
  IF has_function_privilege('anon','public.refresh_public_seo_library()','execute') OR has_function_privilege('authenticated','public.refresh_public_seo_library()','execute')
  THEN RAISE EXCEPTION 'SEO refresh exposed to public roles'; END IF;
  IF EXISTS (SELECT 1 FROM public.public_seo_snapshot WHERE approved AND family->>'slug' ~ '^[0-9]+(-[0-9]+)?-(kg|g|ml|l|ks)->>'slug' HAVING count(distinct family->>'name')>1)
      OR EXISTS (SELECT 1 FROM public.public_seo_snapshot WHERE approved GROUP BY category->>'slug' HAVING count(distinct category->>'name')>1)
  THEN RAISE EXCEPTION 'Conflicting page identifiers'; END IF;
END $$;
ROLLBACK;
) THEN RAISE EXCEPTION 'Size-only family'; END IF;
  IF EXISTS (SELECT 1 FROM public.public_seo_snapshot WHERE approved GROUP BY family->>'slug' HAVING count(distinct family->>'name')>1)
      OR EXISTS (SELECT 1 FROM public.public_seo_snapshot WHERE approved GROUP BY category->>'slug' HAVING count(distinct category->>'name')>1)
  THEN RAISE EXCEPTION 'Conflicting page identifiers'; END IF;
END $$;
ROLLBACK;
