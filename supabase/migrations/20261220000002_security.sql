-- Quetro security layer (docs/DATA_MODEL.md §3, §4.3, §7):
--   1. helpers used by access rules and functions
--   2. integrity triggers (profiles, expense invariants, settlement immutability)
--   3. Row Level Security: members read their groups; nobody writes tables directly
--   4. read views for balances and the activity feed

-- =====================================================================
-- 1. Helpers
-- =====================================================================

-- Groups where the signed-in user is an active member. Used by every access rule.
-- security definer so the rule can read group_members without recursing into its own policy.
create or replace function private.my_group_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select gm.group_id
  from public.group_members gm
  where gm.user_id = (select auth.uid()) and gm.left_at is null
$$;

create or replace function private.is_group_member(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = (select auth.uid()) and gm.left_at is null
  )
$$;

-- Net balance of every member of a group (DATA_MODEL §4.1). Reads tables directly:
-- only called from functions that have already checked membership.
create or replace function private.group_nets(p_group_id uuid)
returns table (member_id uuid, net_minor bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id,
         ( coalesce((select sum(e.amount_minor) from public.expenses e
                     where e.group_id = m.group_id and e.paid_by_member_id = m.id), 0)
         + coalesce((select sum(s.amount_minor) from public.settlements s
                     where s.group_id = m.group_id and s.from_member_id = m.id and s.cancelled_at is null), 0)
         - coalesce((select sum(es.share_minor) from public.expense_splits es
                     where es.group_id = m.group_id and es.member_id = m.id), 0)
         - coalesce((select sum(s.amount_minor) from public.settlements s
                     where s.group_id = m.group_id and s.to_member_id = m.id and s.cancelled_at is null), 0)
         )::bigint
  from public.group_members m
  where m.group_id = p_group_id
$$;

-- Every refusal is raised the same way: message = error code from lib/money/errors.ts,
-- detail = JSON with the extra fields (e.g. {"max": 40000}), hint = 'quetro'.
create or replace function private.fail(p_code text, p_detail jsonb default '{}')
returns void
language plpgsql
as $$
begin
  raise exception using errcode = 'P0001', message = p_code, detail = p_detail::text, hint = 'quetro';
end;
$$;

grant usage on schema private to authenticated;
grant execute on function private.my_group_ids() to authenticated;
grant execute on function private.is_group_member(uuid) to authenticated;

-- =====================================================================
-- 2. Integrity triggers
-- =====================================================================

-- 2a. A profile is created for every new account.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1), ''));
begin
  if v_name = '' then v_name := 'Me'; end if;
  insert into public.profiles (id, display_name) values (new.id, left(v_name, 40));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- 2b. Renaming yourself renames you in every group you're active in.
create or replace function private.sync_member_names()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at := now();
  if new.display_name is distinct from old.display_name then
    update public.group_members set display_name = new.display_name
    where user_id = new.id and left_at is null;
  end if;
  return new;
end;
$$;

create trigger profiles_sync_names
  before update on public.profiles
  for each row execute function private.sync_member_names();

-- 2c. Deleting an account keeps the money history intact (DATA_MODEL §8):
-- memberships become "Former member" (left), ownership passes on, empty groups go away.
create or replace function private.handle_profile_deleted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_next uuid;
begin
  for r in select id, group_id, role from public.group_members where user_id = old.id and left_at is null loop
    update public.group_members
      set display_name = 'Former member', left_at = now(), role = 'member'
      where id = r.id;
    select gm.id into v_next from public.group_members gm
      where gm.group_id = r.group_id and gm.left_at is null and gm.user_id is not null and gm.user_id <> old.id
      order by gm.joined_at, gm.id limit 1;
    if v_next is null then
      delete from public.groups where id = r.group_id;
    elsif r.role = 'owner' then
      update public.group_members set role = 'owner' where id = v_next;
    end if;
  end loop;
  update public.group_members set display_name = 'Former member' where user_id = old.id;
  return old;
end;
$$;

create trigger profiles_before_delete
  before delete on public.profiles
  for each row execute function private.handle_profile_deleted();

-- 2d. A member row never moves to another group.
create or replace function private.protect_member()
returns trigger
language plpgsql
as $$
begin
  if new.id <> old.id or new.group_id <> old.group_id or new.joined_at <> old.joined_at then
    perform private.fail('immutable-field');
  end if;
  return new;
end;
$$;

create trigger group_members_protect
  before update on public.group_members
  for each row execute function private.protect_member();

-- 2e. An edit overwrites an expense, but never its identity or ownership (DATA_MODEL §3.6).
create or replace function private.protect_expense()
returns trigger
language plpgsql
as $$
begin
  if new.id <> old.id or new.group_id <> old.group_id
     or new.created_by_member_id <> old.created_by_member_id or new.created_at <> old.created_at then
    perform private.fail('immutable-field');
  end if;
  return new;
end;
$$;

create trigger expenses_protect
  before update on public.expenses
  for each row execute function private.protect_expense();

-- 2f. The money invariant, checked at commit (DATA_MODEL §3.7). The functions already validate
-- with friendly errors; this is the safety net that makes a lost or invented cent impossible.
create or replace function private.verify_expense(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.expenses;
  v_rows int; v_sum bigint; v_positive int; v_bp_sum bigint; v_bp_nulls int; v_min bigint; v_max bigint; v_bad int;
begin
  select * into e from public.expenses where id = p_id;
  if not found then return; end if; -- deleted: nothing to check

  select count(*), coalesce(sum(share_minor), 0), count(*) filter (where share_minor > 0),
         coalesce(sum(percent_bp), 0), count(*) filter (where percent_bp is null),
         min(share_minor), max(share_minor)
    into v_rows, v_sum, v_positive, v_bp_sum, v_bp_nulls, v_min, v_max
    from public.expense_splits where expense_id = p_id;

  if v_positive = 0 then perform private.fail('no-participants'); end if;
  if v_sum <> e.amount_minor then
    perform private.fail('exact-mismatch', jsonb_build_object('remaining', e.amount_minor - v_sum));
  end if;

  if e.split_method = 'percent' then
    if v_bp_nulls > 0 or v_bp_sum <> 10000 then
      perform private.fail('percent-mismatch', jsonb_build_object('remainingBp', 10000 - v_bp_sum));
    end if;
    -- each share is its percentage of the amount, rounded down or up by one cent
    select count(*) into v_bad from public.expense_splits
      where expense_id = p_id
        and share_minor not between (e.amount_minor * percent_bp) / 10000
                                and (e.amount_minor * percent_bp + 9999) / 10000;
    if v_bad > 0 then perform private.fail('split-invalid'); end if;
  else
    -- no percentages, nobody at zero, and equal splits differ by at most one cent
    if v_bp_nulls <> v_rows or v_positive <> v_rows then perform private.fail('split-invalid'); end if;
    if e.split_method = 'equal' and v_max - v_min > 1 then perform private.fail('split-invalid'); end if;
  end if;
end;
$$;

create or replace function private.check_expense_invariant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'expenses' then
    perform private.verify_expense(new.id);
  elsif tg_op = 'DELETE' then
    perform private.verify_expense(old.expense_id);
  else
    perform private.verify_expense(new.expense_id);
  end if;
  return null;
end;
$$;

create constraint trigger expense_splits_invariant
  after insert or update or delete on public.expense_splits
  deferrable initially deferred
  for each row execute function private.check_expense_invariant();

create constraint trigger expenses_invariant
  after insert or update on public.expenses
  deferrable initially deferred
  for each row execute function private.check_expense_invariant();

-- 2g. Settlements are never edited; the only change allowed is cancelling once (DATA_MODEL §3.8).
create or replace function private.protect_settlement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    -- allowed only as part of deleting the whole group (the group row is already gone then)
    if exists (select 1 from public.groups where id = old.group_id) then
      perform private.fail('settlement-immutable');
    end if;
    return old;
  end if;
  if old.cancelled_at is not null or new.cancelled_at is null
     or (to_jsonb(new) - 'cancelled_at' - 'cancelled_by_member_id')
        <> (to_jsonb(old) - 'cancelled_at' - 'cancelled_by_member_id') then
    perform private.fail('settlement-immutable');
  end if;
  return new;
end;
$$;

create trigger settlements_protect
  before update or delete on public.settlements
  for each row execute function private.protect_settlement();

-- =====================================================================
-- 3. Row Level Security
-- =====================================================================

alter table public.currencies enable row level security;
alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_invites enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_splits enable row level security;
alter table public.settlements enable row level security;
alter table public.activity_events enable row level security;

-- Nobody signed out sees anything; signed-in users only read, and every write goes through
-- the functions in the next migration.
revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
revoke select on public.group_invites from authenticated;
-- the one direct write: editing your own profile's simple fields
grant update (display_name, avatar_url, locale, default_currency) on public.profiles to authenticated;

create policy "currencies are public to signed-in users" on public.currencies
  for select to authenticated using (true);

create policy "read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "update own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "members read their groups" on public.groups
  for select to authenticated using (id in (select private.my_group_ids()));
create policy "members read group members" on public.group_members
  for select to authenticated using (group_id in (select private.my_group_ids()));
create policy "members read expenses" on public.expenses
  for select to authenticated using (group_id in (select private.my_group_ids()));
create policy "members read expense splits" on public.expense_splits
  for select to authenticated using (group_id in (select private.my_group_ids()));
create policy "members read settlements" on public.settlements
  for select to authenticated using (group_id in (select private.my_group_ids()));
create policy "members read activity" on public.activity_events
  for select to authenticated using (group_id in (select private.my_group_ids()));
-- group_invites: no policy at all, so no rows are ever readable directly.

-- =====================================================================
-- 4. Read views (security_invoker: they obey the rules above)
-- =====================================================================

-- One row per member: what they paid, what they consumed, and the difference (§4.1).
create view public.group_member_balances
with (security_invoker = true) as
select m.group_id,
       m.id as member_id,
       p.paid_minor,
       c.consumed_minor,
       (p.paid_minor - c.consumed_minor)::bigint as net_minor
from public.group_members m
cross join lateral (
  select ( coalesce((select sum(e.amount_minor) from public.expenses e
                     where e.group_id = m.group_id and e.paid_by_member_id = m.id), 0)
         + coalesce((select sum(s.amount_minor) from public.settlements s
                     where s.group_id = m.group_id and s.from_member_id = m.id and s.cancelled_at is null), 0)
         )::bigint as paid_minor
) p
cross join lateral (
  select ( coalesce((select sum(es.share_minor) from public.expense_splits es
                     where es.group_id = m.group_id and es.member_id = m.id), 0)
         + coalesce((select sum(s.amount_minor) from public.settlements s
                     where s.group_id = m.group_id and s.to_member_id = m.id and s.cancelled_at is null), 0)
         )::bigint as consumed_minor
) c;

-- Home dashboard: my own balance in each of my groups.
create view public.my_group_balances
with (security_invoker = true) as
select g.id as group_id, g.name as group_name, g.type as group_type, g.currency,
       b.member_id, b.net_minor
from public.group_member_balances b
join public.group_members m on m.id = b.member_id
join public.groups g on g.id = b.group_id
where m.user_id = (select auth.uid()) and m.left_at is null;

-- Activity feed: current expenses, all settlements (cancelled ones flagged) and member events.
-- Read straight from their tables, so an edited expense shows its new values and a deleted one
-- disappears — no stale copies, no edit history.
create view public.group_feed
with (security_invoker = true) as
select e.group_id, 'expense'::text as kind, e.id as entity_id,
       e.expense_date as occurred_on, e.created_at,
       e.created_by_member_id as actor_member_id,
       e.description as title, e.amount_minor, e.currency, e.category,
       e.paid_by_member_id as from_member_id, null::uuid as to_member_id,
       null::timestamptz as cancelled_at, '{}'::jsonb as payload
from public.expenses e
union all
select s.group_id, 'settlement', s.id,
       s.settled_on, s.created_at,
       s.created_by_member_id,
       s.note, s.amount_minor, s.currency, null,
       s.from_member_id, s.to_member_id,
       s.cancelled_at, '{}'::jsonb
from public.settlements s
union all
select a.group_id, a.kind, a.entity_id,
       (a.created_at at time zone 'utc')::date, a.created_at,
       a.actor_member_id,
       null, null, null, null,
       null, null,
       null, a.payload
from public.activity_events a;

revoke all on public.group_member_balances, public.my_group_balances, public.group_feed from anon;
grant select on public.group_member_balances, public.my_group_balances, public.group_feed to authenticated;
