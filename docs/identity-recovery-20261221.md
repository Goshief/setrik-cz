# Identity recovery — production maintenance, 21 December 2026

User explicitly approved filling only five missing derived fields after verification, without changing prices, approval status, photographs or manual fields. This is separate from application deployment. No schema/RLS/function/trigger changes.

- Initial read-only sample: 520 offers, 495 leaflet offers without normalized name/product family, 20 conflicting regular rows, 5 test rows. 0 EAN and 0 store_product_id.
- Dry-run in project code: 495 non-conflicting proposals; fields only normalized_name, normalized_name_canonical, brand_canonical, unit_base and unit_base_qty.
- Inspection of production triggers found a BEFORE UPDATE OF normalized_name trigger which sets approved_image_key and may set image_url, image_alt, image_source and display_image_source_type. It was never disabled.
- 13 batches (40 rows max) read-only checked matches using the existing stable image name resolver and applied only when its result was NULL. Each atomic update locked rows, checked source fields against snapshot, required all five target fields to be NULL, excluded tests, checked no family/comparable keys/EAN/product link, and compared the full old and new offer row excluding only those five fields. Any unexpected difference or row count rolled back the entire batch. Each successful batch was re-read to verify expected values.
- Result: 387 verified updated, 108 blocked by image trigger; 20 conflicts and 5 test rows untouched. Existing price-watch queue trigger saw no matching comparable key; normal database normalization profile refresh is expected. No automatic exact identity acceptance.
- Final read-only verification: 520 total, 412 normalized names (25 pre-existing), 387 canonical normalized names, 387 normalized leaflet offers, 108 remaining leaflet offers, 222 with base quantity/unit, 86 with canonical brand. EAN=0 and product links=0.
- CI for pre-maintenance draft photo workflow succeeded: https://github.com/Goshief/setrik-cz/actions/runs/50896458071. New recovery-plan CI: https://github.com/Goshief/setrik-cz/actions/runs/50899010124 (not yet verified at record creation).

Next: review 108 blocked cases, design and verify a separated explicit image assignment path instead of relying on automatic trigger; review 20 conflicts; source confirmed GTIN and exact product identity; keep family candidates review-only. Do not equate normalization with a matched SKU.
