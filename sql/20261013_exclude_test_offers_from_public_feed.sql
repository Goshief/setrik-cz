-- Keep synthetic fixtures out of every consumer of the public offers feed.
-- Source type remains explicit in offers_raw; test rows never masquerade as leaflet deals.
DO $$
DECLARE
  definition text;
  updated_definition text;
BEGIN
  SELECT pg_get_viewdef('public.offers_visible'::regclass, true)
    INTO definition;

  IF position('app_private.offers_visible_core c' IN definition) = 0 THEN
    RAISE EXCEPTION 'Unexpected public.offers_visible definition; aborting';
  END IF;

  updated_definition := replace(
    definition,
    'FROM app_private.offers_visible_core c;',
    'FROM app_private.offers_visible_core c WHERE c.source_type <> ''test'';'
  );

  IF updated_definition = definition THEN
    RAISE EXCEPTION 'Could not add the test-source exclusion; aborting';
  END IF;

  EXECUTE 'CREATE OR REPLACE VIEW public.offers_visible AS ' || updated_definition;
END $$;

NOTIFY pgrst, 'reload schema';
