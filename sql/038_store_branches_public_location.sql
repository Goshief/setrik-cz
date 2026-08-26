-- P01: veřejné čtení pouze aktivních poboček a ověřený počáteční dataset.
-- Zdroje adres jsou oficiální lokátory retailerů. Souřadnice jsou
-- ověřené mapové body těchto adres. Zápisy jsou idempotentní.

alter table public.store_branches enable row level security;

revoke insert, update, delete, truncate, references, trigger
on table public.store_branches
from anon, authenticated;

grant select on table public.store_branches to anon, authenticated;

drop policy if exists "Active store branches are publicly readable"
on public.store_branches;

create policy "Active store branches are publicly readable"
on public.store_branches
for select
to anon, authenticated
using (is_active = true);

comment on table public.store_branches is
'Retail branch coordinates for radius filtering. Public roles may read active branches only; writes remain server-only.';

insert into public.store_branches
  (retailer_id, branch_name, address_line, city, postal_code, country_code,
   latitude, longitude, source, source_branch_id, is_active, updated_at)
values
  ('lidl', 'Lidl Vyškov', 'Brněnská 471/11', 'Vyškov', '68201', 'CZ',
   49.2741700, 16.9919900,
   'https://www.lidl.cz/s/cs-CZ/vyhledavac-prodejen/vyskov/brnenska-471-11/',
   'lidl-vyskov-brnenska-471-11', true, now()),
  ('kaufland', 'Kaufland Vyškov', 'Cukrovarská 492/4', 'Vyškov', '68201', 'CZ',
   49.2746053, 16.9946100,
   'https://prodejny.kaufland.cz/aktualne/servis/prodejna/vyskov-5210.html',
   'kaufland-vyskov-5210', true, now()),
  ('albert', 'Albert Hypermarket Vyškov, U Jandovky', 'U Jandovky 2',
   'Vyškov', '68201', 'CZ', 49.2741636, 16.9894639,
   'https://www.albert.cz/nase-prodejny/hypermarket-vyskov-u-jandovky',
   'albert-vyskov-u-jandovky', true, now()),
  ('albert', 'Albert Supermarket Vyškov, Na Hraničkách',
   'Na Hraničkách 589/34', 'Vyškov', '68201', 'CZ',
   49.2817000, 16.9861000,
   'https://www.albert.cz/nase-prodejny/supermarket-vyskov-na-hranickach',
   'albert-vyskov-na-hranickach', true, now())
on conflict (retailer_id, source_branch_id)
where source_branch_id is not null
do update set
  branch_name = excluded.branch_name,
  address_line = excluded.address_line,
  city = excluded.city,
  postal_code = excluded.postal_code,
  country_code = excluded.country_code,
  latitude = excluded.latitude,
  longitude = excluded.longitude,
  source = excluded.source,
  is_active = excluded.is_active,
  updated_at = now();
