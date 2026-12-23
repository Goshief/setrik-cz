BEGIN;
CREATE TEMP TABLE category_plan(id bigint PRIMARY KEY, expected_name text, old_category text, old_canonical text, new_canonical text) ON COMMIT DROP;
INSERT INTO category_plan VALUES
(1024,'Český čerstvý kapr půlky · cena za 100 g, max. 5 balení',NULL,NULL,'ryby'),
(1029,'Krůtí prsa · cena za 1 kg, max. 5 balení',NULL,NULL,'maso a uzeniny'),
(1048,'Sváteční baby krůta',NULL,NULL,'maso a uzeniny'),
(1049,'Telecí řízky',NULL,NULL,'maso a uzeniny'),
(1054,'Český čerstvý kapr filet · max. 5 balení na nákup',NULL,NULL,'ryby'),
(1056,'Krevety loupané vařené',NULL,NULL,'ryby'),
(1057,'Treska obecná',NULL,NULL,'ryby'),
(1059,'Ústřice · 12 ks',NULL,NULL,'ryby'),
(1060,'Candát obecný',NULL,NULL,'ryby'),
(1061,'DELUXE Humr americký · za kus, cca 500 g',NULL,NULL,'ryby'),
(1062,'Mořský vlk',NULL,NULL,'ryby'),
(1295,'SILVERCREST Nerezová pánev Premium 28 cm · Lidl Plus a 8 známek',NULL,NULL,'domácí potřeby'),
(1296,'SILVERCREST Nerezový hrnec Premium 24 cm · Lidl Plus a 8 známek',NULL,NULL,'domácí potřeby'),
(1297,'SILVERCREST Nerezová pánev Premium 24 cm · Lidl Plus a 8 známek',NULL,NULL,'domácí potřeby'),
(1298,'SILVERCREST Nerezový hrnec Premium 20 cm · Lidl Plus a 8 známek',NULL,NULL,'domácí potřeby'),
(1299,'SILVERCREST Sada příborů 16 dílů · Lidl Plus a 8 známek',NULL,NULL,'domácí potřeby'),
(1383,'Vánočanda',NULL,NULL,'pečivo'),
(1385,'Ananas',NULL,NULL,'ovoce a zelenina'),
(1387,'České brambory konzumní pozdní volné',NULL,NULL,'ovoce a zelenina'),
(1393,'Tuková veka krájená, balená',NULL,NULL,'pečivo'),
(1394,'Banány',NULL,NULL,'ovoce a zelenina'),
(1397,'Brambory salátové prané, varný typ A',NULL,NULL,'ovoce a zelenina'),
(1399,'Rajčata mini Roma',NULL,NULL,'ovoce a zelenina'),
(1400,'Čerstvá vejce podestýlková velikost M',NULL,NULL,'potraviny'),
(1401,'Choceňské tradiční pomazánkové (více druhů)',NULL,NULL,'mléčné výrobky'),
(1403,'YoPRO Mix and crunch (2 druhy)',NULL,NULL,'mléčné výrobky'),
(1404,'Veselá kráva (více druhů)',NULL,NULL,'mléčné výrobky'),
(1407,'Smetanito (více druhů)',NULL,NULL,'mléčné výrobky'),
(1408,'Mascarpone',NULL,NULL,'mléčné výrobky'),
(1409,'Nivea antiperspirant dámský nebo pánský (vybrané druhy)',NULL,NULL,'drogerie'),
(1413,'Nivea Nourishing krém',NULL,NULL,'drogerie'),
(1414,'Nivea Men gel na holení (různé druhy)',NULL,NULL,'drogerie'),
(1415,'BANDERAS EdT',NULL,NULL,'drogerie'),
(1416,'TONINO LAMBORGHINI EdT',NULL,NULL,'drogerie'),
(1418,'BILLA Prosciutto Crudo',NULL,NULL,'maso a uzeniny'),
(1419,'Srdce domova Vejce v aspiku',NULL,NULL,'potraviny'),
(1420,'BILLA Mozzarella',NULL,NULL,'mléčné výrobky'),
(1421,'BILLA Grana Padano strouhaný',NULL,NULL,'mléčné výrobky'),
(1422,'Bánovecká motanička',NULL,NULL,'mléčné výrobky'),
(1423,'Antica Cantina Wrap Tortillas',NULL,NULL,'pečivo'),
(1426,'BILLA Filety z tresky aljašské',NULL,NULL,'ryby'),
(1427,'Seditky Piškoty kulaté',NULL,NULL,'sladkosti'),
(1428,'Hamé Švestková povidla slazená',NULL,NULL,'potraviny'),
(1430,'Kikkoman Sójová omáčka s dávkovačem',NULL,NULL,'potraviny'),
(1431,'Nice Bites Kešu pražené, solené',NULL,NULL,'slané snacky'),
(1432,'Linteo Kapesníčky box',NULL,NULL,'drogerie'),
(1433,'LINDT Pralinky Swiss Luxury Selection',NULL,NULL,'sladkosti'),
(1434,'LINDT Pralinky Hochfein',NULL,NULL,'sladkosti'),
(1435,'IBK TRADE Mix ořechů s brusinkami',NULL,NULL,'potraviny'),
(1438,'Mortadella',NULL,NULL,'maso a uzeniny'),
(1442,'Pletenec s pekanovými ořechy ze zmrazeného polotovaru',NULL,NULL,'pečivo'),
(1451,'KOLIBA Jadel natur/s kořením',NULL,NULL,'mléčné výrobky'),
(1452,'NOWACO Filé z Aljašky porce',NULL,NULL,'ryby'),
(1453,'Arašídy pražené, solené',NULL,NULL,'slané snacky'),
(1456,'PAJERO Květák obalovaný',NULL,NULL,'mražené'),
(1457,'Tekutý škrob flower/caribic',NULL,NULL,'drogerie'),
(1458,'BONA VITA Sójové maxi plátky',NULL,NULL,'potraviny'),
(1459,'Směs ořechů a ovoce',NULL,NULL,'potraviny'),
(1460,'Kešu natural',NULL,NULL,'potraviny'),
(1461,'SOLTINO Preclíky slané',NULL,NULL,'slané snacky'),
(1463,'VÁNOČKA S MÁSLEM A MEDEM',NULL,NULL,'pečivo'),
(1464,'WELLGOOD KUKUŘIČNÁ STROUHANKA',NULL,NULL,'potraviny'),
(1465,'STROUHANKA Z PEČIVA CRIP CROP',NULL,NULL,'potraviny'),
(1466,'SMAŽENÁ ZAVÁŘKA PENNY',NULL,NULL,'potraviny'),
(1467,'MED LUČNÍ',NULL,NULL,'potraviny'),
(1468,'COFFEE WHITENER CASABLANCA',NULL,NULL,'potraviny'),
(1470,'Rajčata koktejlová',NULL,NULL,'ovoce a zelenina'),
(1471,'Vocílkův Karbanátek',NULL,NULL,'maso a uzeniny'),
(1472,'Zátkovy Válcované řezané nudle',NULL,NULL,'potraviny'),
(1474,'Tatarský biftek',NULL,NULL,'maso a uzeniny'),
(1475,'Krevety vařené loupané',NULL,NULL,'ryby'),
(1476,'Tenké plátky z krkovice',NULL,NULL,'maso a uzeniny'),
(1477,'Panzani Omáčka (více druhů)',NULL,NULL,'potraviny'),
(1478,'Hellmann’s Tatarská omáčka, Majonéza',NULL,NULL,'potraviny'),
(1483,'Nivea Deosprej (více druhů)',NULL,NULL,'drogerie'),
(1484,'Obličejová Ampoule foam',NULL,NULL,'drogerie'),
(1485,'CENTELLA SKIN1004 Cleansing oil',NULL,NULL,'drogerie'),
(1491,'Koule do koupele s překvapením',NULL,NULL,'drogerie'),
(1492,'Mandle pražené, solené',NULL,NULL,'slané snacky'),
(1493,'Arašídy pražené, solené',NULL,NULL,'slané snacky'),
(1494,'Makadamové ořechy solené',NULL,NULL,'slané snacky'),
(1496,'Směs kešu a brusinek',NULL,NULL,'potraviny'),
(1497,'PAPRIKY ČERVENÉ ŠPIČATÉ KAPIE',NULL,NULL,'ovoce a zelenina'),
(1498,'CITRONY',NULL,NULL,'ovoce a zelenina'),
(1500,'David Beckham pánská EDT',NULL,NULL,'drogerie'),
(1501,'Sunar BIO křupky jahoda nebo mango',NULL,NULL,'potraviny'),
(1503,'Mixsoon kolagenový krém s PDRN',NULL,NULL,'drogerie'),
(1504,'Cosrx Advanced Snail92 pleťový krém',NULL,NULL,'drogerie'),
(1505,'Sensodyne Repair & Protect Whitening zubní pasta',NULL,NULL,'drogerie'),
(1506,'Dolce&Gabbana Light Blue dámská EDT',NULL,NULL,'drogerie'),
(1507,'Versace Bright Crystal dámská EDT',NULL,NULL,'drogerie'),
(1509,'Ječné kroupy zabijačkové, lámanka',NULL,NULL,'potraviny'),
(1513,'Medokomerc Med květový pastovaný',NULL,NULL,'potraviny'),
(1515,'Kikkoman Sójová omáčka',NULL,NULL,'potraviny'),
(1516,'K-Classic Směs ořechů Royal',NULL,NULL,'potraviny'),
(1520,'VALAŠSKÁ KYŠKA',NULL,NULL,'mléčné výrobky'),
(1524,'BRAMBOROVÝ KNEDLÍK',NULL,NULL,'potraviny'),
(1525,'SÁDLO ŘEZNÍKŮV TALÍŘ škvařené',NULL,NULL,'maso a uzeniny'),
(1527,'PIŠKOTY SEDITKY SEDITA',NULL,NULL,'sladkosti'),
(1530,'JIHLAVANKA ESPRESSO',NULL,NULL,'káva a čaj'),
(1532,'OŘECHY MIX',NULL,NULL,'potraviny'),
(1533,'CRANBERRIES',NULL,NULL,'potraviny'),
(1534,'ARAŠÍDY pražené solené',NULL,NULL,'slané snacky'),
(1535,'ARAŠÍDY pražené solené',NULL,NULL,'slané snacky'),
(1536,'PEKANOVÉ OŘECHY',NULL,NULL,'potraviny'),
(1538,'Ferrero Rocher',NULL,NULL,'sladkosti'),
(1539,'Maliny',NULL,NULL,'ovoce a zelenina'),
(1542,'Rajčata cherry oválná',NULL,NULL,'ovoce a zelenina'),
(1544,'Excellent Vánoční cukroví chlazené',NULL,NULL,'sladkosti'),
(1545,'Heinz Omáčka (2 druhy)',NULL,NULL,'potraviny'),
(1546,'Asia Time Chilli omáčka',NULL,NULL,'potraviny'),
(1550,'Tesco Kaki',NULL,NULL,'ovoce a zelenina'),
(1552,'Ananas',NULL,NULL,'ovoce a zelenina'),
(1554,'AURA Vonná svíčka ve skle (různé druhy)',NULL,NULL,'domácí potřeby'),
(1555,'Fino maska na vlasy',NULL,NULL,'drogerie'),
(1557,'Haruharu Black Rice Free tonikum',NULL,NULL,'drogerie'),
(1559,'Allnature chia semínka',NULL,NULL,'potraviny'),
(1560,'Glade svíčka Apple and Cinnamon',NULL,NULL,'domácí potřeby');
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '3s';
CREATE TEMP TABLE before_state ON COMMIT DROP AS SELECT 'offers_raw' AS table_name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(t)::text),',' ORDER BY md5(to_jsonb(t)::text)),'')) AS fingerprint FROM public.offers_raw t
UNION ALL
SELECT 'offer_normalization_profiles' AS table_name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(t)::text),',' ORDER BY md5(to_jsonb(t)::text)),'')) AS fingerprint FROM public.offer_normalization_profiles t
UNION ALL
SELECT 'product_match_decisions' AS table_name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(t)::text),',' ORDER BY md5(to_jsonb(t)::text)),'')) AS fingerprint FROM public.product_match_decisions t
UNION ALL
SELECT 'store_products' AS table_name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(t)::text),',' ORDER BY md5(to_jsonb(t)::text)),'')) AS fingerprint FROM public.store_products t
UNION ALL
SELECT 'product_images' AS table_name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(t)::text),',' ORDER BY md5(to_jsonb(t)::text)),'')) AS fingerprint FROM public.product_images t
UNION ALL
SELECT 'product_match_learning_rules' AS table_name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(t)::text),',' ORDER BY md5(to_jsonb(t)::text)),'')) AS fingerprint FROM public.product_match_learning_rules t
UNION ALL
SELECT 'confidence_review_queue' AS table_name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(t)::text),',' ORDER BY md5(to_jsonb(t)::text)),'')) AS fingerprint FROM public.confidence_review_queue t
UNION ALL
SELECT 'price_watch_queue' AS table_name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(t)::text),',' ORDER BY md5(to_jsonb(t)::text)),'')) AS fingerprint FROM public.price_watch_queue t
UNION ALL
SELECT 'offer_price_snapshots' AS table_name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(t)::text),',' ORDER BY md5(to_jsonb(t)::text)),'')) AS fingerprint FROM public.offer_price_snapshots t
UNION ALL
SELECT 'products' AS table_name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(t)::text),',' ORDER BY md5(to_jsonb(t)::text)),'')) AS fingerprint FROM public.products t;
CREATE TEMP TABLE before_offers ON COMMIT DROP AS SELECT o.* FROM public.offers_raw o JOIN category_plan p ON p.id=o.id;
CREATE TEMP TABLE before_decisions ON COMMIT DROP AS SELECT d.* FROM public.product_match_decisions d JOIN category_plan p ON p.id=d.offer_id;
DO $$ DECLARE n integer; BEGIN
UPDATE public.offers_raw o SET category_canonical=p.new_canonical FROM category_plan p WHERE o.id=p.id AND o.extracted_name=p.expected_name AND o.category IS NOT DISTINCT FROM p.old_category AND o.category_canonical IS NOT DISTINCT FROM p.old_canonical AND current_date BETWEEN o.valid_from AND o.valid_to;
GET DIAGNOSTICS n = ROW_COUNT; IF n <> 118 THEN RAISE EXCEPTION 'Expected 118 updates, got %', n; END IF;
END $$;
-- Dry run by default. Change to COMMIT only after approval and trigger review.

WITH after_state AS (SELECT 'offers_raw' AS table_name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(t)::text),',' ORDER BY md5(to_jsonb(t)::text)),'')) AS fingerprint FROM public.offers_raw t
UNION ALL
SELECT 'offer_normalization_profiles' AS table_name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(t)::text),',' ORDER BY md5(to_jsonb(t)::text)),'')) AS fingerprint FROM public.offer_normalization_profiles t
UNION ALL
SELECT 'product_match_decisions' AS table_name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(t)::text),',' ORDER BY md5(to_jsonb(t)::text)),'')) AS fingerprint FROM public.product_match_decisions t
UNION ALL
SELECT 'store_products' AS table_name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(t)::text),',' ORDER BY md5(to_jsonb(t)::text)),'')) AS fingerprint FROM public.store_products t
UNION ALL
SELECT 'product_images' AS table_name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(t)::text),',' ORDER BY md5(to_jsonb(t)::text)),'')) AS fingerprint FROM public.product_images t
UNION ALL
SELECT 'product_match_learning_rules' AS table_name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(t)::text),',' ORDER BY md5(to_jsonb(t)::text)),'')) AS fingerprint FROM public.product_match_learning_rules t
UNION ALL
SELECT 'confidence_review_queue' AS table_name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(t)::text),',' ORDER BY md5(to_jsonb(t)::text)),'')) AS fingerprint FROM public.confidence_review_queue t
UNION ALL
SELECT 'price_watch_queue' AS table_name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(t)::text),',' ORDER BY md5(to_jsonb(t)::text)),'')) AS fingerprint FROM public.price_watch_queue t
UNION ALL
SELECT 'offer_price_snapshots' AS table_name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(t)::text),',' ORDER BY md5(to_jsonb(t)::text)),'')) AS fingerprint FROM public.offer_price_snapshots t
UNION ALL
SELECT 'products' AS table_name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(t)::text),',' ORDER BY md5(to_jsonb(t)::text)),'')) AS fingerprint FROM public.products t) SELECT a.table_name,b.rows AS before_rows,a.rows AS after_rows,b.fingerprint IS DISTINCT FROM a.fingerprint AS changed FROM after_state a JOIN before_state b USING(table_name) ORDER BY 1;
SELECT o.id,b.store_product_id AS old_link,o.store_product_id AS new_link FROM public.offers_raw o JOIN before_offers b USING(id) WHERE o.store_product_id IS DISTINCT FROM b.store_product_id;
SELECT o.id FROM public.offers_raw o JOIN before_offers b USING(id) WHERE (to_jsonb(o)-'category_canonical') IS DISTINCT FROM (to_jsonb(b)-'category_canonical');
SELECT d.offer_id,b.status AS old_status,d.status AS new_status,b.product_id AS old_product,d.product_id AS new_product FROM public.product_match_decisions d JOIN before_decisions b USING(offer_id) WHERE (d.status,d.product_id,d.store_product_id) IS DISTINCT FROM (b.status,b.product_id,b.store_product_id);
ROLLBACK;
