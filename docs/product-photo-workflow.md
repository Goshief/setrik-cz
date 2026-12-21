# Pracovní postup pro získávání a opakované využití produktových fotografií

Schéma potvrzeného směru práce (21.12.2026):
1. Hledat nejdřív v interním storage.
2. Pokud odpovídající fotografie chybí, hledat v povoleném zdroji.
3. Schválit a přiřadit k produktu/skupině výrobků.
4. U dalších importů znovu využít existující schválenou vazbu.

## Krok 1 — interní galerie
Storage `product-types` obsahuje 120 PNG a jejich 120 WebP sourozenců plus další WebP. Výběr galerie dříve vracel obě přípony jako dvě samostatné položky. Upřednostnit WebP jen pokud existuje stejný název souboru s příponou .webp, zachovat samostatná PNG/JPEG, původní soubory nemazat. Chybu listingu nezaměňovat za prázdnou galerii. Tento PR opravuje načtení existující galerie, nikoli celý proces schvalování.

## Krok 2 — externí kandidáti a licence
- Výrobce/obchodník: autorizovaný produktový feed nebo explicitní povolení k užití produktové fotografie. Samotná veřejná dostupnost souboru není doložením oprávnění.
- Open Food Facts: existující projektová integrace dle docs/off-known-limitations.md je pouze ručně schvalovaná. Oficiální licence obrázků je CC BY-SA; respektovat uvedení zdroje, licenční podmínky, označení úprav a případná další práva na grafické prvky obalu. Pro velké objemy použít doporučenou datovou sadu, nikoli masově zatěžovat API. Zdroje ověřeny 21.12.2026:
  - https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/tutorials/license-be-on-the-legal-side/
  - https://github.com/openfoodfacts/openfoodfacts-server/blob/main/docs/api/how-to-download-images.md
- Vlastní fotografie / ilustrace: uložit autora, vlastní zdroj a typ (konkrétní výrobek vs. obecná ilustrace).
- Nikdy nevytvářet produktové fotografie výřezem z letáku, nestahovat obrázky z Cenita bez doloženého svolení a nebrat obecný vyhledávač za evidenci licence.

Každý externí kandidát musí mít zdrojovou stránku, původ obrázku, konkrétní licenční podmínky a (je-li dostupný) EAN. Pokud identita výrobku nebo licence není doložitelná, nepoužít. Fotografie již uložené v registru mohou být jen reprezentativní, nikdy jim nezvyšovat status automaticky.

## Krok 3 — schválení
Existující `offer_image_overrides` rozlišuje offer, entity a product_type; první má nejvyšší prioritu. Nabídka může nést jinou značku, variantu nebo balení, proto přesný obal ukládat na ověřený canonical product ID / EAN (ne na celý obecný product_type). Ilustraci typu schválit a označit samostatně. Návrh nesmí změnit veřejnou fotografii bez schválení. Záznam musí mít interní ověřený objekt, původ/licenci, identitu a schvalujícího admina.

## Krok 4 — reuse
Při importu hledat nejdřív již schválený přesný produkt, potom ověřenou obecnou ilustraci. U nejednoznačnosti nebo konfliktu založit kontrolu, ne automatické přepsání. Uchovat audit rozhodnutí a předcházet duplicitnímu uložení stejného obrázku. Image overrides jsou existující mechanismus, ale jejich bezpečné napojení na nové kandidáty je další úkol. Bez jakékoli změny RLS nebo produkčních dat v tomto PR.

Fronta připravená v PR #227, WebP přímé URL v PR #226. Oba prošly CI; nejsou tím automaticky nasazené. Navazující UI a reálné schvalování vyžadují zvláštní ověření.

## Integrated draft — 2026-12-21
The administration now has a proposed live read-only intake endpoint and UI. Current offer-specific overrides are counted only when their URL identifies an existing own storage object. Opening a linked unresolved approved offer limits the gallery to own storage and the action to the individual offer. Grouping is a queue aid, not a product identity. External rights verification and exact-product reuse across future imports remain pending; broad product-type overrides are not equivalent to exact product approval. No deployment or production writes were performed. UI preview and authenticated test evidence are required before merging.

## Krok 4 — přesné opakované použití, druhá revize 21.12.2026
Read-only audit produkčního schématu: 520 nabídek, 0 EAN, 0 vazeb store_product_id, 137 rodinných product záznamů bez EAN; 520 rozhodnutí matcheru, 0 přijatých (478 no_match, 42 review); 115 primárních auto/representative fotek a 0 schválených. Rodinný registr není katalog konkrétních balení. Žádné automatické propojení podle názvu.
Připraveno v draftu: administrátorské API pro ruční potvrzení existujícího vlastního WebP k jedinému aktivnímu produktu s platným EAN, s neprázdnou licencí, doloženým zdrojem, potvrzením práv a skutečného produktu (žádné výřezy z letáku). Podporuje vlastní fotografii nebo doložené povolení výrobce; neumožňuje hotlink ani stahování libovolných URL. Udávat pouze neveřejně necitlivé reference k povolení, nikoli smluvní tajemství. OFF zatím neaktivovat bez vyřešení atribuce. Automatické opakované použití v root JSON importu jen s výslovným ean_verified=true, platným GTIN a jednoznačně uloženou schválenou přesnou fotografií; bez přepsání existujícího obrázku, ověření existence objektu, cache v dávce. Registry jsou stávající; žádné SQL změny, žádné produkční zápisy. Flag SETRIK_APPROVED_PHOTO_REUSE=1 slouží pouze pro budoucí test, default off. Nezapíná import writes, ani nemění jejich recovery gate. Ještě není napojený parser, upload/konverze externího obrázku, ověřený katalog GTIN ani UI pro tento případ. Před nasazením je nutná izolovaná transakční a vizuální kontrola; neprovádět masové párování rodin.
