-- P05: user-controlled offer matching with tamper-resistant audit.
alter table public.user_shopping_list
  add column if not exists match_mode text not null default 'comparable',
  add column if not exists allow_different_brand boolean not null default false,
  add column if not exists allow_different_package boolean not null default false;

alter table public.user_shopping_list
  drop constraint if exists user_shopping_list_match_mode_check;

alter table public.user_shopping_list
  add constraint user_shopping_list_match_mode_check
  check (match_mode in ('exact', 'comparable', 'substitute'));

create table if not exists public.user_shopping_match_policy_audit (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  list_key text not null,
  previous_policy jsonb not null,
  next_policy jsonb not null,
  changed_at timestamptz not null default now()
);

create index if not exists user_shopping_match_policy_audit_user_changed_idx
  on public.user_shopping_match_policy_audit (user_id, changed_at desc);

alter table public.user_shopping_match_policy_audit enable row level security;

revoke all on table public.user_shopping_match_policy_audit from anon;
revoke all on table public.user_shopping_match_policy_audit from authenticated;
grant select on table public.user_shopping_match_policy_audit to authenticated;
grant select, insert, update, delete on table public.user_shopping_match_policy_audit to service_role;
grant usage, select on sequence public.user_shopping_match_policy_audit_id_seq to service_role;

drop policy if exists user_shopping_match_policy_audit_select_own
  on public.user_shopping_match_policy_audit;
create policy user_shopping_match_policy_audit_select_own
  on public.user_shopping_match_policy_audit
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create schema if not exists private;
revoke all on schema private from public;
revoke all on schema private from anon;
revoke all on schema private from authenticated;

create or replace function private.audit_user_shopping_match_policy()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null
     and (select auth.uid()) <> new.user_id then
    raise exception 'Cannot audit another user shopping-list policy';
  end if;

  insert into public.user_shopping_match_policy_audit (
    user_id, list_key, previous_policy, next_policy
  )
  values (
    new.user_id,
    new.list_key,
    jsonb_build_object(
      'mode', old.match_mode,
      'allowDifferentBrand', old.allow_different_brand,
      'allowDifferentPackage', old.allow_different_package
    ),
    jsonb_build_object(
      'mode', new.match_mode,
      'allowDifferentBrand', new.allow_different_brand,
      'allowDifferentPackage', new.allow_different_package
    )
  );
  return new;
end;
$$;

revoke all on function private.audit_user_shopping_match_policy() from public;
revoke all on function private.audit_user_shopping_match_policy() from anon;
revoke all on function private.audit_user_shopping_match_policy() from authenticated;

drop trigger if exists user_shopping_match_policy_audit_trigger
  on public.user_shopping_list;
create trigger user_shopping_match_policy_audit_trigger
after update of match_mode, allow_different_brand, allow_different_package
on public.user_shopping_list
for each row
when (
  old.match_mode is distinct from new.match_mode
  or old.allow_different_brand is distinct from new.allow_different_brand
  or old.allow_different_package is distinct from new.allow_different_package
)
execute function private.audit_user_shopping_match_policy();

revoke all on table public.user_shopping_list from anon;
grant select, insert, update, delete on table public.user_shopping_list to authenticated;
grant all on table public.user_shopping_list to service_role;
