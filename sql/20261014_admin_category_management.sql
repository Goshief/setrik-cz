-- Category management v1. Apply through a reviewed Supabase migration.
create table if not exists public.catalog_categories (
  id text primary key check (id ~ '^[a-z0-9_]{2,80}$'),
  parent_id text references public.catalog_categories(id) on delete restrict,
  label text not null check (char_length(trim(label)) between 2 and 120),
  description text not null default '',
  image_url text,
  seo_title text,
  seo_description text,
  sort_order integer not null default 0,
  visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint catalog_categories_not_self_parent check (parent_id is distinct from id)
);
create index if not exists catalog_categories_parent_order on public.catalog_categories(parent_id,sort_order);
alter table public.catalog_categories enable row level security;
revoke all on public.catalog_categories from anon, authenticated;
grant select on public.catalog_categories to anon, authenticated;
create policy "catalog_categories_public_read_visible" on public.catalog_categories
  for select to anon, authenticated using (visible);
create table if not exists public.catalog_category_changes (
  id bigint generated always as identity primary key,
  category_id text not null,
  action text not null,
  before_data jsonb,
  after_data jsonb,
  actor_id uuid,
  created_at timestamptz not null default now()
);
alter table public.catalog_category_changes enable row level security;
revoke all on public.catalog_category_changes from anon, authenticated;
create table if not exists public.catalog_offer_category_overrides (
  offer_id text primary key,
  category_id text not null references public.catalog_categories(id) on delete restrict,
  actor_id uuid,
  updated_at timestamptz not null default now()
);
alter table public.catalog_offer_category_overrides enable row level security;
revoke all on public.catalog_offer_category_overrides from anon, authenticated;

-- Seed the current public taxonomy without replacing existing admin edits.
insert into public.catalog_categories (id,parent_id,label,sort_order,visible) values
('ovoce_zelenina',null,'Ovoce a zelenina',0,true),
('pekarna_cukrarna',null,'Pekárna a cukrárna',10,true),
('mlecne_chlazene',null,'Mléčné a chlazené',20,true),
('maso_ryby',null,'Maso a ryby',30,true),
('uzeniny_lahudky',null,'Uzeniny a lahůdky',40,true),
('trvanlive',null,'Trvanlivé potraviny',50,true),
('napoje',null,'Nápoje',60,true),
('mrazene',null,'Mražené potraviny',70,true),
('hotova_jidla',null,'Hotová jídla',80,true),
('drogerie',null,'Drogerie',90,true),
('kosmetika',null,'Kosmetika',100,true),
('dite',null,'Dítě',110,true),
('zvirata',null,'Zvířata',120,true),
('domacnost_zahrada',null,'Domácnost a zahrada',130,true),
('zdravi',null,'Zdraví a životní styl',140,true),
('lekarna',null,'Lékárna',150,true)
on conflict (id) do nothing;
insert into public.catalog_categories (id,parent_id,label,sort_order,visible) values
('ovoce_zelenina__ovoce','ovoce_zelenina','Ovoce',0,true),
('ovoce_zelenina__zelenina','ovoce_zelenina','Zelenina',10,true),
('pekarna_cukrarna__chleb_pecivo','pekarna_cukrarna','Chléb a běžné pečivo',0,true),
('pekarna_cukrarna__sladke_pecivo','pekarna_cukrarna','Sladké pečivo',10,true),
('mlecne_chlazene__mleko_jogurty','mlecne_chlazene','Mléko a jogurty',0,true),
('mlecne_chlazene__syry','mlecne_chlazene','Sýry',10,true),
('mlecne_chlazene__maslo_smetana','mlecne_chlazene','Máslo, tvaroh a smetana',20,true),
('maso_ryby__drubez','maso_ryby','Drůbež',0,true),
('maso_ryby__veprove_hovezi','maso_ryby','Vepřové a hovězí',10,true),
('maso_ryby__ryby','maso_ryby','Ryby a mořské plody',20,true),
('uzeniny_lahudky__sunka_salam','uzeniny_lahudky','Šunky a salámy',0,true),
('uzeniny_lahudky__parky_klobasy','uzeniny_lahudky','Párky a klobásy',10,true),
('uzeniny_lahudky__lahudky_pastiky','uzeniny_lahudky','Lahůdky a paštiky',20,true),
('trvanlive__prilohy','trvanlive','Rýže a těstoviny',0,true),
('trvanlive__peceni','trvanlive','Pečení',10,true),
('trvanlive__konzervy_omacky','trvanlive','Konzervy a omáčky',20,true),
('trvanlive__sladkosti','trvanlive','Sladkosti',30,true),
('napoje__nealkoholicke','napoje','Nealkoholické nápoje',0,true),
('napoje__kava_caj','napoje','Káva a čaj',10,true),
('napoje__alkohol','napoje','Alkoholické nápoje',20,true),
('mrazene__zmrzlina','mrazene','Zmrzliny',0,true),
('mrazene__mrazena_jidla','mrazene','Mražená jídla a přílohy',10,true),
('hotova_jidla__pizza','hotova_jidla','Pizza',0,true),
('hotova_jidla__sendvice_bagety','hotova_jidla','Sendviče a bagety',10,true),
('hotova_jidla__ostatni_hotova','hotova_jidla','Ostatní hotová jídla',20,true),
('drogerie__prani','drogerie','Praní',0,true),
('drogerie__uklid','drogerie','Úklid',10,true),
('drogerie__papir','drogerie','Papírové zboží',20,true),
('kosmetika__vlasy_telo','kosmetika','Vlasy a tělo',0,true),
('kosmetika__plet','kosmetika','Péče o pleť',10,true),
('kosmetika__ustni_hygiena','kosmetika','Ústní hygiena',20,true),
('dite__pleny','dite','Pleny a přebalování',0,true),
('dite__detska_vyziva','dite','Dětská výživa',10,true),
('zvirata__psi','zvirata','Pro psy',0,true),
('zvirata__kocky','zvirata','Pro kočky',10,true),
('zvirata__ostatni_zvirata','zvirata','Ostatní zvířata',20,true),
('domacnost_zahrada__kuchyne','domacnost_zahrada','Kuchyně',0,true),
('domacnost_zahrada__vybaveni','domacnost_zahrada','Vybavení domácnosti',10,true),
('domacnost_zahrada__zahrada','domacnost_zahrada','Zahrada',20,true),
('zdravi__specialni_vyziva','zdravi','Speciální výživa',0,true),
('zdravi__fitness','zdravi','Fitness a sportovní výživa',10,true),
('lekarna__leky','lekarna','Léky',0,true),
('lekarna__vitaminy_doplnky','lekarna','Vitamíny a doplňky',10,true),
('lekarna__zdravotnicke_potreby','lekarna','Zdravotnické potřeby',20,true)
on conflict (id) do nothing;
