# View `offers_visible`

Aby se ve frontendu zobrazila srovnávací cena, view musí propagovat sloupce z `offers_raw`:

- `unit_price_value`
- `unit_price_unit`

Pokud je view jen `SELECT * FROM offers_raw WHERE …`, nové sloupce se objeví po přidání do tabulky.
