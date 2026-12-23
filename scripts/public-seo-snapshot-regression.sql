-- Review in staging before applying. No public grants.
BEGIN;
CREATE TABLE public.public_seo_snapshot (
  id uuid PRIMARY KEY REFERENCES public.products(id) ON DELETE RESTRICT,
  product jsonb NOT NULL,
  family jsonb NOT NULL,
  category jsonb NOT NULL,
  stores jsonb NOT NULL DEFAULT '[]'::jsonb,
  approved boolean NOT NULL DEFAULT false,
  CHECK (jsonb_typeof(product) = 'object' AND coalesce(product->>'slug','') ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND coalesce(product->>'name','') <> ''),
  CHECK (jsonb_typeof(family) = 'object' AND coalesce(family->>'slug','') ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND coalesce(family->>'name','') <> ''),
  CHECK (jsonb_typeof(category) = 'object' AND coalesce(category->>'slug','') ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND coalesce(category->>'name','') <> ''),
  CHECK (jsonb_typeof(stores) = 'array')
);
CREATE UNIQUE INDEX public_seo_snapshot_product_slug ON public.public_seo_snapshot ((product->>'slug'));
ALTER TABLE public.public_seo_snapshot ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.public_seo_snapshot FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.public_seo_snapshot TO service_role;
CREATE FUNCTION public.prevent_seo_product_slug_change() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.product->>'slug' IS DISTINCT FROM OLD.product->>'slug' THEN
    RAISE EXCEPTION 'Persistent SEO product identity cannot change';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.prevent_seo_product_slug_change() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER immutable_seo_product_slug BEFORE UPDATE ON public.public_seo_snapshot
FOR EACH ROW EXECUTE FUNCTION public.prevent_seo_product_slug_change();
-- Deliberately rollback until registry and publication tests pass.
INSERT INTO public.public_seo_snapshot(id,product,family,category)
SELECT id,'{"slug":"seo-test","name":"SEO test"}','{"slug":"test-family","name":"Test family"}','{"slug":"test-category","name":"Test category"}' FROM public.products LIMIT 1;
DO $test$ BEGIN
 IF (SELECT count(*) FROM public.public_seo_snapshot) <> 1 THEN RAISE EXCEPTION 'fixture missing'; END IF;
 IF EXISTS (SELECT 1 FROM public.public_seo_snapshot WHERE approved) THEN RAISE EXCEPTION 'unexpected approval'; END IF;
 IF has_table_privilege('anon','public.public_seo_snapshot','SELECT') OR has_table_privilege('authenticated','public.public_seo_snapshot','SELECT') THEN RAISE EXCEPTION 'public access'; END IF;
 BEGIN
 UPDATE public.public_seo_snapshot SET product=jsonb_set(product,'{slug}','"changed"');
 RAISE EXCEPTION 'slug mutation accepted' USING ERRCODE='XX000';
 EXCEPTION WHEN raise_exception THEN
 IF SQLERRM <> 'Persistent SEO product identity cannot change' THEN RAISE; END IF;
 END;
END $test$;
SELECT 'PASS' AS registry_security_and_identity;
ROLLBACK;
