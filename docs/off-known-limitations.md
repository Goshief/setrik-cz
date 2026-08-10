# OFF known limitations

## Manual approve only (co je dnes)

- Candidate obrázek se do finálního renderingu dostane pouze přes ruční akci admina `Použít tento obrázek`.
- Samotný `suggested` kandidát nic automaticky nepřepisuje.
- Schválení vždy stahuje obrázek do interního storage; hotlink na externí URL se nepoužívá.

## Auto-approve zatím není

- Neexistuje automatické schválení ani při vysoké confidence.
- Každý kandidát vyžaduje lidské potvrzení nebo zamítnutí.
- Tím je nižší riziko špatného obrázku v produkci, ale vyšší operační náročnost.

## Kde mohou být false positive matche

- Match pouze přes `product_name + brand` může vrátit podobný, ale jiný produkt.
- Rizikové jsou generické názvy (např. "Mléko", "Jogurt bílý"), kde je více variant obalu.
- OFF data mohou mít zastaralé nebo regionálně odlišné obrázky.
- I při správném brandu může být záměna velikosti/balení (např. 250g vs 500g).

## Rizikové typy produktů

- Privátní značky s častými redesigny obalů.
- Sezónní/limitované edice.
- Produkty s minimálním textovým odlišením mezi variantami (flavor/gramáž).
- Kategorie s vysokou podobností etiket (mléčné výrobky, minerální vody, sladkosti).

## Další známá omezení provozu

- EAN není ve všech vstupech dostupný; fallback na textové hledání zvyšuje nejistotu.
- OFF lookup je best-effort: timeout/HTTP chyba/invalid image typ jen přeskočí kandidáta, flow nespadne.
- Po rejectu se stejný kandidát bez resetu obvykle znovu nenabídne, což je žádoucí proti loopu.
- Šetřík správně používá pouze `approved_image_key`; bez něj zobrazí `Bez obrázku`.

## Nice to have later

- Auto-approve pravidla pouze pro bezpečné případy (exact EAN + valid image).
- Jemnější deduplikace kandidátů (hash obsahu + canonical external id).
- Lepší observability dashboard nad reject důvody a confidence pásmy.

