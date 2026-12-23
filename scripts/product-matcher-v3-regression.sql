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
-- Proposed only; validate in rollback transaction before deployment.
CREATE OR REPLACE FUNCTION public.evaluate_offer_product_match(p_offer_id bigint, p_apply boolean DEFAULT true)
 RETURNS product_match_decisions
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  o public.offers_raw%rowtype;
  op public.offer_normalization_profiles%rowtype;
  r record;
  second_score numeric:=0;
  candidate_json jsonb:='[]'::jsonb;
  decision_status text;
  decision_reasons jsonb;
  new_sp uuid;
  existing_product uuid;
  identity_product uuid;
  identity_count integer:=0;
  identity_method text;
  identity_score numeric;
  sig text;
  g text;
  rule_id uuid;
  outrow public.product_match_decisions%rowtype;
begin
  select * into o from public.offers_raw where id=p_offer_id;
  if not found then raise exception 'offer % not found',p_offer_id; end if;

  if o.store_product_id is not null then
    select sp.product_id into existing_product
    from public.store_products sp
    join public.products p on p.id=sp.product_id and p.is_active=true
    where sp.id=o.store_product_id and sp.store_id=o.store_id and sp.is_active=true;
    if existing_product is not null then
      insert into public.product_match_decisions(offer_id,product_id,store_product_id,method,score,margin,status,reasons,candidates,matcher_version,decided_at,applied_at)
      values(o.id,existing_product,o.store_product_id,'existing_store_product',1,1,'accepted','["existing_store_product_mapping"]','[]','20261223-v3',now(),now())
      on conflict(offer_id) do update set product_id=excluded.product_id,store_product_id=excluded.store_product_id,method=excluded.method,score=1,margin=1,status='accepted',reasons=excluded.reasons,candidates='[]',matcher_version=excluded.matcher_version,decided_at=now(),applied_at=now()
      returning * into outrow;
      return outrow;
    end if;
  end if;

  g:=case when public.is_valid_gtin(o.ean) then public.normalize_gtin(o.ean) else null end;
  if g is not null then
    select count(distinct x.product_id) into identity_count
    from (
      select p.id product_id from public.products p where p.is_active=true and public.normalize_gtin(p.ean)=g
      union
      select sp.product_id from public.store_products sp join public.products p on p.id=sp.product_id and p.is_active=true
      where sp.is_active=true and public.normalize_gtin(sp.ean)=g
    ) x;
    if identity_count=1 then
      select x.product_id into identity_product from (
        select p.id product_id from public.products p where p.is_active=true and public.normalize_gtin(p.ean)=g
        union
        select sp.product_id from public.store_products sp join public.products p on p.id=sp.product_id and p.is_active=true
        where sp.is_active=true and public.normalize_gtin(sp.ean)=g
      ) x limit 1;
      identity_method:='ean'; identity_score:=1;
    end if;
  end if;

  if identity_product is null and nullif(btrim(o.source_external_id),'') is not null then
    select count(distinct sp.product_id) into identity_count
    from public.store_products sp join public.products p on p.id=sp.product_id and p.is_active=true
    where sp.store_id=o.store_id and sp.external_id=btrim(o.source_external_id) and sp.is_active=true;
    if identity_count=1 then
      select sp.product_id into identity_product
      from public.store_products sp join public.products p on p.id=sp.product_id and p.is_active=true
      where sp.store_id=o.store_id and sp.external_id=btrim(o.source_external_id) and sp.is_active=true
      limit 1;
      identity_method:='retailer_external_id'; identity_score:=0.995;
    end if;
  end if;

  if identity_product is null then
    sig:=public.product_match_signature(o.id);
    select lr.id,lr.product_id into rule_id,identity_product
    from public.product_match_learning_rules lr
    join public.products p on p.id=lr.product_id and p.is_active=true
    where lr.status='active' and (
      (g is not null and lr.rule_type='ean' and lr.store_id='' and lr.rule_key=g)
      or (nullif(btrim(o.source_external_id),'') is not null and lr.rule_type='retailer_external_id' and lr.store_id=o.store_id and lr.rule_key=btrim(o.source_external_id))
      or (sig is not null and lr.rule_type='normalized_signature' and lr.store_id=o.store_id and lr.rule_key=sig)
    )
    order by case lr.rule_type when 'ean' then 1 when 'retailer_external_id' then 2 else 3 end
    limit 1;
    if identity_product is not null then
      identity_method:='learned_rule'; identity_score:=0.98;
      update public.product_match_learning_rules set use_count=use_count+1,last_used_at=now(),updated_at=now() where id=rule_id;
    end if;
  end if;

  if identity_product is not null then
    if p_apply then new_sp:=public.apply_product_match_identity(o.id,identity_product,identity_method); end if;
    insert into public.product_match_decisions(offer_id,product_id,store_product_id,method,score,margin,status,reasons,candidates,matcher_version,decided_at,applied_at)
    values(o.id,identity_product,new_sp,identity_method,identity_score,1,'accepted',jsonb_build_array(identity_method||'_exact'),'[]','20261223-v3',now(),case when p_apply then now() end)
    on conflict(offer_id) do update set product_id=excluded.product_id,store_product_id=excluded.store_product_id,method=excluded.method,score=excluded.score,margin=excluded.margin,status='accepted',reasons=excluded.reasons,candidates='[]',matcher_version=excluded.matcher_version,decided_at=now(),applied_at=excluded.applied_at
    returning * into outrow;
    if p_apply then
      update public.confidence_review_queue set status='approved',resolved_at=now(),resolution_note='Auto-matched by 20261223-v3 ('||identity_method||')'
      where entity_type='offer' and entity_id=o.id::text and feature='product_matching' and status='open';
    end if;
    return outrow;
  end if;

  select * into op from public.offer_normalization_profiles where offers_raw_id=o.id;
  if not found then
    perform public.refresh_offer_normalization_profile(o.id);
    select * into op from public.offer_normalization_profiles where offers_raw_id=o.id;
  end if;

  with scored as (
    select p.id product_id,pn.name_key,pn.issues,
      public.match_token_jaccard(op.name_key,pn.name_key) name_sim,
      (op.brand_key is not null and pn.brand_key=op.brand_key) brand_exact,
      (op.quantity_value is not null and pn.quantity_value is not null and op.quantity_unit=pn.quantity_unit
       and abs(op.quantity_value-pn.quantity_value)<=greatest(0.01,op.quantity_value*0.02)) qty_exact,
      (coalesce(o.multipack_count,1)=coalesce(p.pack_count,1)) pack_exact,
      greatest(0,least(1,
        0.50*public.match_token_jaccard(op.name_key,pn.name_key)
        +case when op.brand_key is not null and pn.brand_key=op.brand_key then 0.15 else 0 end
        +case when op.quantity_value is not null and pn.quantity_value is not null and op.quantity_unit=pn.quantity_unit and abs(op.quantity_value-pn.quantity_value)<=greatest(0.01,op.quantity_value*0.02) then 0.15 else 0 end
        +case when coalesce(o.multipack_count,1)=coalesce(p.pack_count,1) then 0.10 else 0 end
        +case when op.category_key is not null and pn.category_key=op.category_key then 0.05 else 0 end
        +case when op.subcategory_key is not null and pn.subcategory_key=op.subcategory_key then 0.05 else 0 end
        -case when op.brand_key is not null and pn.brand_key is not null and pn.brand_key<>op.brand_key then 0.20 else 0 end
        -case when op.quantity_value is not null and pn.quantity_value is not null and op.quantity_unit=pn.quantity_unit and abs(op.quantity_value-pn.quantity_value)>greatest(0.01,op.quantity_value*0.10) then 0.25 else 0 end
        -case when coalesce(o.multipack_count,1)<>coalesce(p.pack_count,1) then 0.15 else 0 end
        -case when pn.issues ? 'comparison_group_category_mismatch' then 0.15 else 0 end
      )) score
    from public.products p join public.product_normalization_profiles pn on pn.product_id=p.id where p.is_active=true
      and public.match_token_jaccard(op.name_key,pn.name_key)>=0.30
  ), ranked as (select *,row_number() over(order by score desc,name_sim desc,product_id) rn from scored)
  select * into r from ranked where rn=1;

  with scored as (
    select p.id product_id,public.match_token_jaccard(op.name_key,pn.name_key) name_sim,
      greatest(0,least(1,
        0.50*public.match_token_jaccard(op.name_key,pn.name_key)
        +case when op.brand_key is not null and pn.brand_key=op.brand_key then 0.15 else 0 end
        +case when op.quantity_value is not null and pn.quantity_value is not null and op.quantity_unit=pn.quantity_unit and abs(op.quantity_value-pn.quantity_value)<=greatest(0.01,op.quantity_value*0.02) then 0.15 else 0 end
        +case when coalesce(o.multipack_count,1)=coalesce(p.pack_count,1) then 0.10 else 0 end
        +case when op.category_key is not null and pn.category_key=op.category_key then 0.05 else 0 end
        +case when op.subcategory_key is not null and pn.subcategory_key=op.subcategory_key then 0.05 else 0 end
        -case when op.brand_key is not null and pn.brand_key is not null and pn.brand_key<>op.brand_key then 0.20 else 0 end
        -case when op.quantity_value is not null and pn.quantity_value is not null and op.quantity_unit=pn.quantity_unit and abs(op.quantity_value-pn.quantity_value)>greatest(0.01,op.quantity_value*0.10) then 0.25 else 0 end
        -case when coalesce(o.multipack_count,1)<>coalesce(p.pack_count,1) then 0.15 else 0 end
        -case when pn.issues ? 'comparison_group_category_mismatch' then 0.15 else 0 end
      )) score
    from public.products p join public.product_normalization_profiles pn on pn.product_id=p.id where p.is_active=true
      and public.match_token_jaccard(op.name_key,pn.name_key)>=0.30
  ), ranked as (select *,row_number() over(order by score desc,name_sim desc,product_id) rn from scored)
  select coalesce(max(score) filter(where rn=2),0),
         coalesce(jsonb_agg(jsonb_build_object('product_id',product_id,'score',round(score,4),'name_similarity',round(name_sim,4)) order by rn) filter(where rn<=3),'[]'::jsonb)
  into second_score,candidate_json from ranked;

  if r.score>=0.92 and (r.score-second_score)>=0.12 and r.name_sim>=0.85
     and not(r.issues ? 'comparison_group_category_mismatch')
     and r.pack_exact and (r.qty_exact or (r.name_sim=1 and r.brand_exact)) then
    decision_status:='accepted'; decision_reasons:='["high_confidence","clear_margin","pack_compatible"]';
  elsif r.score>=0.45 then
    decision_status:='review'; decision_reasons:='["ambiguous_or_incomplete_match"]';
  else
    decision_status:='no_match'; decision_reasons:='["insufficient_match_evidence"]';
  end if;

  if decision_status='accepted' and p_apply then
    new_sp:=public.apply_product_match_identity(o.id,r.product_id,'structured_fuzzy');
  end if;

  insert into public.product_match_decisions(offer_id,product_id,store_product_id,method,score,margin,status,reasons,candidates,matcher_version,decided_at,applied_at)
  values(o.id,r.product_id,new_sp,'structured_fuzzy',coalesce(r.score,0),coalesce(r.score,0)-second_score,decision_status,decision_reasons,candidate_json,'20261223-v3',now(),case when decision_status='accepted' and p_apply then now() end)
  on conflict(offer_id) do update set product_id=excluded.product_id,store_product_id=excluded.store_product_id,method=excluded.method,score=excluded.score,margin=excluded.margin,status=excluded.status,reasons=excluded.reasons,candidates=excluded.candidates,matcher_version=excluded.matcher_version,decided_at=now(),applied_at=excluded.applied_at
  returning * into outrow;

  if decision_status in ('review','no_match') and o.store_id in ('albert','billa','globus','kaufland','lidl','penny','tesco','makro','dm','rossmann','coop','terno') then
    insert into public.confidence_review_queue(entity_type,entity_id,feature,risk,retailer_id,reason,status,created_at)
    values('offer',o.id::text,'product_matching',case when decision_status='no_match' then 'high' else 'medium' end,o.store_id,case when decision_status='no_match' then 'Matcher nenašel dostatečně spolehlivý canonical produkt.' else 'Matcher našel kandidáta, ale jistota nebo odstup od druhého kandidáta není dostatečný.' end,'open',now())
    on conflict(entity_type,entity_id,feature) where status='open' and feature='product_matching'
    do update set risk=excluded.risk,reason=excluded.reason,retailer_id=excluded.retailer_id;
  elsif decision_status='accepted' and p_apply then
    update public.confidence_review_queue set status='approved',resolved_at=now(),resolution_note='Auto-matched by 20261223-v3'
    where entity_type='offer' and entity_id=o.id::text and feature='product_matching' and status='open';
  end if;
  return outrow;
end;
$function$
;
DO $$ DECLARE n integer; BEGIN
UPDATE public.offers_raw o SET category_canonical=p.new_canonical FROM category_plan p WHERE o.id=p.id AND o.extracted_name=p.expected_name AND o.category IS NOT DISTINCT FROM p.old_category AND o.category_canonical IS NOT DISTINCT FROM p.old_canonical AND current_date BETWEEN o.valid_from AND o.valid_to;
GET DIAGNOSTICS n = ROW_COUNT; IF n <> 118 THEN RAISE EXCEPTION 'Expected 118 updates, got %', n; END IF;
END $$;
-- Dry run by default. Change to COMMIT only after approval and trigger review.

DO $$ BEGIN
IF (SELECT count(*) FROM product_match_decisions d JOIN category_plan p ON p.id=d.offer_id WHERE d.product_id IS NULL) <> 114 THEN RAISE EXCEPTION 'Unexpected candidate count'; END IF;
IF EXISTS(SELECT 1 FROM product_match_decisions d JOIN category_plan p ON p.id=d.offer_id WHERE d.status='accepted') THEN RAISE EXCEPTION 'Unexpected acceptance'; END IF;
IF EXISTS(SELECT 1 FROM product_match_decisions d JOIN category_plan p ON p.id=d.offer_id CROSS JOIN LATERAL jsonb_array_elements(d.candidates) c WHERE (c->>'name_similarity')::numeric < 0.30) THEN RAISE EXCEPTION 'Low similarity candidate'; END IF;
IF EXISTS(SELECT 1 FROM offers_raw o JOIN category_plan p ON p.id=o.id WHERE o.store_product_id IS NOT NULL) THEN RAISE EXCEPTION 'Unexpected link'; END IF;
END $$;
SELECT 'PASS' AS regression_result;
ROLLBACK;