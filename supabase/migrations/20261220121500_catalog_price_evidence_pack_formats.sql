create or replace view public.catalog_price_evidence_v1 with (security_invoker=true) as
with originals as (
 select c.id,c.leaflet_id,c.page_no,c.product_name,c.price_sale,c.source_bbox,d.retailer_id,
 coalesce(c.item_valid_from,d.valid_from) as starts,coalesce(c.item_valid_to,d.valid_to) as ends,
 lower(trim(regexp_replace(translate(c.source_text,'|•','  '),'\s+',' ','g'))) body,
 c.pack_qty,c.pack_unit_qty,c.pack_unit,c.extraction_payload->>'pack_hint' hint, to_char(c.price_sale,'FM99990.00') p
 from public.leaflet_item_candidates c join public.leaflet_documents d on d.id=c.leaflet_id
 where c.status='unreviewed' and c.reviewed_at is null and c.approved_offer_id is null
 and c.currency='CZK' and c.price_sale between 1 and 20000 and round(c.price_sale,2)=c.price_sale
 and not coalesce(c.loyalty_required,false) and c.price_loyalty is null and c.price_without_loyalty is null
 and c.promo_condition is null and c.promo_label is null and coalesce(c.minimum_quantity,1)=1
 and c.page_no between 1 and coalesce(d.page_count,1000) and c.source_bbox is not null
 and d.valid_from=c.leaflet_valid_from and d.valid_to=c.leaflet_valid_to
 and d.valid_from<=coalesce(c.item_valid_from,d.valid_from) and d.valid_to>=coalesce(c.item_valid_to,d.valid_to)
 and (now() at time zone 'Europe/Prague')::date between coalesce(c.item_valid_from,d.valid_from) and coalesce(c.item_valid_to,d.valid_to)
 and length(c.product_name) between 4 and 100 and length(c.source_text)<180
 and c.product_name !~ '[�*]' and (c.source_text like '%=%' or d.retailer_id='penny')
 and c.source_text !~* '(�|kart|klub|card|aplik|kupon|kupón|club|plus|při |zdarma|slev|věrnost|platí|od [0-9]|do [0-9]|záloh|max\.?|limit|minim|pouze|[+*×]|[0-9]\s*x\s*[0-9]|[0-9]\.[0-9]+\.|nákup|výhod|vyprodání|člen|bonus|kód|dní|[0-9] +bal\.)'
), eligible as (
 select *,case
 when retailer_id='penny' and body !~ '=' then
 regexp_replace(regexp_replace(body,'^(super cena! |nabídka jedinečná )','','i'),' ((?:1|100) (?:kg|l|ml|g)) ([0-9]+,[0-9]{2} kč)$',' \1 = \2')
 when retailer_id='lidl' and right(body,length(p)+1)=' '||p and body ~ 'kč [0-9]+\.[0-9]{2}$' then
 replace(p,'.',',')||' '||left(body,length(body)-length(p)-1)
 else body end t
 from originals
), parsed as (
 select *, regexp_match(t,'(?:^| )([0-9]{1,5}(?:[,.][0-9]{1,3})?) *(kg|ml|ks|g|l|rolí)\M[, ]*(?:více druhů |různé druhy |láhev )?(?:\(= *(1|100) *(kg|ml|ks|g|l|role) +|(1|100) *(kg|ml|ks|g|l|role) *= *)([0-9]{1,5}[,.][0-9]{2})(?: *kč|\))(?: (?:vybrané|různé|více) druh[yů])?$') m
 from eligible where strpos(t,lower(product_name))>0 and length(t)-length(replace(t,'=',''))=1
 and (select count(*) from regexp_matches(t,'[0-9] *(kg|ml|ks|g|l|rolí|role)\M','g'))=2
 and (select count(*) from regexp_matches(t,'[0-9]+[,.][0-9]{2}\M','g'))<=3
 and (starts_with(t,replace(p,'.',' ')||' ') or starts_with(t,replace(p,'.',',')||' ') or starts_with(t,'naše cena '||replace(p,'.',',')||' ') or (t ~ '^- [0-9]+ ?% [0-9]+,[0-9]{2} ' and split_part(regexp_replace(t,'^- [0-9]+ ?% [0-9]+,[0-9]{2} ',''),' ',1)=replace(p,'.',',')))
), amounts as (
 select *,replace(m[1],',','.')::numeric qty,m[2] unit,coalesce(m[3],m[5])::int refqty,coalesce(m[4],m[6]) refunit,replace(m[7],',','.')::numeric refprice
 from parsed where m is not null
), checked as (
 select *, qty*case when unit in ('kg','l') then 1000 else 1 end quantity,
 refqty*case when refunit in ('kg','l') then 1000 else 1 end basis
 from amounts where qty>0 and ((pack_qty is null and pack_unit_qty is null) or coalesce(pack_qty,1)*coalesce(pack_unit_qty,1)=qty) and (pack_unit is null or lower(pack_unit)=unit)
 and (hint is null or replace(lower(hint),' ','')=replace(m[1],'.',',')||unit)
 and ((unit in ('g','kg') and refunit in ('g','kg')) or (unit in ('l','ml') and refunit in ('l','ml')) or (unit='rolí' and refunit='role') or (unit='ks' and refunit='ks'))
)
select distinct on (retailer_id,lower(product_name),qty,unit,price_sale,starts,ends) id,leaflet_id,page_no,product_name,price_sale,source_bbox,retailer_id,starts,ends,qty,unit,refprice,refqty,refunit,substring(t from '(vybrané druhy|různé druhy|více druhů)') as selection from checked where abs(price_sale*basis-refprice*quantity)<=quantity*0.005 and refprice>0 order by retailer_id,lower(product_name),qty,unit,price_sale,starts,ends,page_no,id;
revoke all on public.catalog_price_evidence_v1 from public,anon,authenticated;
grant select on public.catalog_price_evidence_v1 to service_role;
