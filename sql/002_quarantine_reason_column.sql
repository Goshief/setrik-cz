-- Spusť v Supabase, pokud už máš offers_quarantine se sloupcem `reason` (starší verze).

alter table public.offers_quarantine
  add column if not exists quarantine_reason text;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'offers_quarantine'
      and column_name = 'reason'
  ) then
    update public.offers_quarantine
    set quarantine_reason = coalesce(quarantine_reason, reason);
    alter table public.offers_quarantine drop column reason;
  end if;
end $$;

update public.offers_quarantine
set quarantine_reason = 'legacy_unknown'
where quarantine_reason is null;

alter table public.offers_quarantine
  alter column quarantine_reason set not null;
