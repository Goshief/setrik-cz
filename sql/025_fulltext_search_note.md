# Fulltext / trigram (pozdější fáze)

Homepage aktuálně používá `ILIKE` na `extracted_name` a `normalized_name` (viz `src/lib/offerSearch.ts`).

Pro větší objemy dat v Postgresu zvaž:

- `pg_trgm` + GIN index na `lower(extracted_name)` / `normalized_name`
- nebo `tsvector` sloupec `search_text` plněný triggerem

Migrace zde v repu zatím není — doplň podle zátěže v Supabase.
