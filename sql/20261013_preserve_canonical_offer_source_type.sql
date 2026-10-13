-- Do not rewrite a synthetic source_type to 'leaflet' in the public feed.
-- The view also excludes source_type='test'; this preserves canonical lineage for all remaining rows.
DO $$
DECLARE
  definition text;
  updated_definition text;
BEGIN
  SELECT pg_get_viewdef('public.offers_visible'::regclass, true)
    INTO definition;

  updated_definition := replace(
    definition,
    E'CASE\n            WHEN source_type = ''test''::text THEN ''leaflet''::text\n            ELSE source_type\n        END AS source_type',
    'source_type'
  );

  IF updated_definition = definition THEN
    RAISE EXCEPTION 'Could not remove the source-type rewrite; aborting';
  END IF;

  EXECUTE 'CREATE OR REPLACE VIEW public.offers_visible AS ' || updated_definition;
END $$;

NOTIFY pgrst, 'reload schema';
