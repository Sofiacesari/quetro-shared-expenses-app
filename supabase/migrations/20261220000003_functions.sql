-- Quetro write functions (docs/DATA_MODEL.md §6). Every change to groups and money goes through
-- these: each runs as one transaction, checks who is calling, and applies the same rules — with the
-- same error codes — as the TypeScript reference in lib/money/ledger.ts.
--
-- Everything that moves balances starts by locking the group row, so inside one group these run
-- one at a time (two settlements can't both slip under the limit, nobody leaves mid-edit).

-- =====================================================================
-- Internal helpers
-- =====================================================================

create or replace function private.lock_group(p_group_id uuid)
returns public.groups
language plpgsql
security definer
set search_path = ''
as $$
declare g public.groups;
begin
  select * into g from public.groups where id = p_group_id for update;
  if not found then perform private.fail('not-found'); end if;
  return g;
end;
$$;

-- The caller's active membership in a group, or a refusal.
create or replace function private.me(p_group_id uuid)
returns public.group_members
language plpgsql
security definer
set search_path = ''
as $$
declare m public.group_members;
begin
  if (select auth.uid()) is null then perform private.fail('not-authenticated'); end if;
  select * into m from public.group_members
    where group_id = p_group_id and user_id = (select auth.uid()) and left_at is null;
  -- outsiders learn nothing about the group, not even that it exists
  if not found then perform private.fail('not-found'); end if;
  return m;
end;
$$;

-- Every person must exist in this group and still be in it.
create or replace function private.require_active(p_group_id uuid, p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid; v_left timestamptz;
begin
  foreach v_id in array p_ids loop
    select left_at into v_left from public.group_members where id = v_id and group_id = p_group_id;
    if not found then
      perform private.fail('unknown-member', jsonb_build_object('memberId', v_id));
    elsif v_left is not null then
      perform private.fail('member-left', jsonb_build_object('memberId', v_id));
    end if;
  end loop;
end;
$$;

create or replace function private.check_amount(p_amount bigint)
returns void
language plpgsql
as $$
begin
  if p_amount is null or p_amount <= 0 then perform private.fail('amount-not-positive'); end if;
  if p_amount > 99999999999 then
    perform private.fail('amount-too-large', jsonb_build_object('max', 99999999999));
  end if;
end;
$$;

create or replace function private.net_of(p_group_id uuid, p_member_id uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select n.net_minor from private.group_nets(p_group_id) n where n.member_id = p_member_id), 0)
$$;

-- Validates split rows sent by the app ([{member_id, share_minor, percent_bp?}]) with friendly
-- errors, then writes them. The commit-time trigger re-checks the same invariant.
create or replace function private.write_splits(e public.expenses, p_splits jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
  v_sum bigint;
  v_bp bigint;
begin
  if p_splits is null or jsonb_typeof(p_splits) <> 'array' or jsonb_array_length(p_splits) = 0 then
    perform private.fail('no-participants');
  end if;
  if exists (select 1 from jsonb_array_elements(p_splits) x
             where jsonb_typeof(x -> 'share_minor') <> 'number'
                or (x ->> 'share_minor')::numeric <> trunc((x ->> 'share_minor')::numeric)) then
    perform private.fail('amount-not-whole');
  end if;
  if exists (select 1 from jsonb_array_elements(p_splits) x where (x ->> 'share_minor')::bigint < 0
             or coalesce((x ->> 'percent_bp')::int, 0) < 0) then
    perform private.fail('negative-share');
  end if;

  select array_agg((x ->> 'member_id')::uuid), sum((x ->> 'share_minor')::bigint), sum((x ->> 'percent_bp')::bigint)
    into v_ids, v_sum, v_bp
    from jsonb_array_elements(p_splits) x;
  if cardinality(v_ids) <> (select count(distinct u) from unnest(v_ids) u) then
    perform private.fail('split-invalid');
  end if;
  perform private.require_active(e.group_id, v_ids);

  if e.split_method = 'percent' and coalesce(v_bp, 0) <> 10000 then
    perform private.fail('percent-mismatch', jsonb_build_object('remainingBp', 10000 - coalesce(v_bp, 0)));
  end if;
  if v_sum <> e.amount_minor then
    perform private.fail('exact-mismatch', jsonb_build_object('remaining', e.amount_minor - v_sum));
  end if;

  insert into public.expense_splits (expense_id, group_id, member_id, share_minor, percent_bp)
  select e.id, e.group_id, (x ->> 'member_id')::uuid, (x ->> 'share_minor')::bigint,
         case when e.split_method = 'percent' then (x ->> 'percent_bp')::int end
  from jsonb_array_elements(p_splits) x;
  -- the full invariant now, so a bad split gets a clear error instead of a failed commit
  perform private.verify_expense(e.id);
end;
$$;

-- Hands ownership to the longest-standing member who has an account (D9).
create or replace function private.pass_ownership(p_group_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.group_members
                 where group_id = p_group_id and role = 'owner' and left_at is null) then
    update public.group_members set role = 'owner'
    where id = (select id from public.group_members
                where group_id = p_group_id and left_at is null and user_id is not null
                order by joined_at, id limit 1);
  end if;
end;
$$;

create or replace function private.new_token()
returns text
language sql
volatile
as $$
  select rtrim(translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_'), '=')
$$;

-- =====================================================================
-- Groups & members
-- =====================================================================

create or replace function public.create_group(p_name text, p_type text, p_currency text, p_cover text default null)
returns public.groups
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  g public.groups;
  v_name text;
begin
  if v_uid is null then perform private.fail('not-authenticated'); end if;
  select display_name into v_name from public.profiles where id = v_uid;
  insert into public.groups (name, type, currency, cover, created_by)
    values (btrim(p_name), p_type, upper(p_currency), p_cover, v_uid)
    returning * into g;
  insert into public.group_members (group_id, user_id, display_name, role)
    values (g.id, v_uid, coalesce(v_name, 'Me'), 'owner');
  return g;
end;
$$;

-- Any member may rename the group or change its cover (PRODUCT_SPEC §3.3);
-- the currency is locked once there is any expense or settlement.
create or replace function public.update_group(p_group_id uuid, p_name text, p_type text, p_currency text, p_cover text default null)
returns public.groups
language plpgsql
security definer
set search_path = ''
as $$
declare g public.groups; m public.group_members;
begin
  g := private.lock_group(p_group_id);
  m := private.me(p_group_id);
  if upper(p_currency) <> g.currency and (
       exists (select 1 from public.expenses where group_id = p_group_id)
    or exists (select 1 from public.settlements where group_id = p_group_id)) then
    perform private.fail('currency-locked');
  end if;
  update public.groups
    set name = btrim(p_name), type = p_type, currency = upper(p_currency), cover = p_cover, updated_at = now()
    where id = p_group_id
    returning * into g;
  insert into public.activity_events (group_id, actor_member_id, kind, payload)
    values (p_group_id, m.id, 'group_updated', jsonb_build_object('name', g.name));
  return g;
end;
$$;

-- Owner only, and only when everyone is settled up. Everything in the group goes with it.
create or replace function public.delete_group(p_group_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare m public.group_members;
begin
  perform private.lock_group(p_group_id);
  m := private.me(p_group_id);
  if m.role <> 'owner' then perform private.fail('not-owner'); end if;
  if exists (select 1 from private.group_nets(p_group_id) where net_minor <> 0) then
    perform private.fail('group-not-settled');
  end if;
  delete from public.groups where id = p_group_id;
end;
$$;

create or replace function public.add_placeholder_member(p_group_id uuid, p_name text)
returns public.group_members
language plpgsql
security definer
set search_path = ''
as $$
declare m public.group_members; v_new public.group_members;
begin
  perform private.lock_group(p_group_id);
  m := private.me(p_group_id);
  insert into public.group_members (group_id, placeholder, display_name)
    values (p_group_id, true, btrim(p_name))
    returning * into v_new;
  insert into public.activity_events (group_id, actor_member_id, kind, entity_id, payload)
    values (p_group_id, m.id, 'member_added', v_new.id, jsonb_build_object('name', v_new.display_name));
  return v_new;
end;
$$;

create or replace function public.leave_group(p_group_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare m public.group_members; v_net bigint;
begin
  perform private.lock_group(p_group_id);
  m := private.me(p_group_id);
  v_net := private.net_of(p_group_id, m.id);
  if v_net <> 0 then perform private.fail('balance-not-zero', jsonb_build_object('net', v_net)); end if;
  update public.group_members set left_at = now(), role = 'member' where id = m.id;
  insert into public.activity_events (group_id, actor_member_id, kind, entity_id, payload)
    values (p_group_id, m.id, 'member_left', m.id, jsonb_build_object('name', m.display_name));
  if not exists (select 1 from public.group_members
                 where group_id = p_group_id and left_at is null and user_id is not null) then
    delete from public.groups where id = p_group_id; -- nobody with an account is left
  else
    perform private.pass_ownership(p_group_id);
  end if;
end;
$$;

create or replace function public.remove_member(p_member_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_group uuid; m public.group_members; t public.group_members; v_net bigint;
begin
  select group_id into v_group from public.group_members where id = p_member_id;
  if not found then perform private.fail('not-found'); end if;
  perform private.lock_group(v_group);
  m := private.me(v_group);
  if m.role <> 'owner' then perform private.fail('not-owner'); end if;
  if m.id = p_member_id then perform private.fail('same-person'); end if; -- use leave_group
  select * into t from public.group_members where id = p_member_id;
  if t.left_at is not null then perform private.fail('member-left', jsonb_build_object('memberId', t.id)); end if;
  v_net := private.net_of(v_group, t.id);
  if v_net <> 0 then perform private.fail('balance-not-zero', jsonb_build_object('net', v_net)); end if;
  update public.group_members set left_at = now() where id = t.id;
  insert into public.activity_events (group_id, actor_member_id, kind, entity_id, payload)
    values (v_group, m.id, 'member_removed', t.id, jsonb_build_object('name', t.display_name));
end;
$$;

-- =====================================================================
-- Invites (one link per group, 7 days, any member can share or reset)
-- =====================================================================

create or replace function public.get_or_reset_invite(p_group_id uuid, p_reset boolean default false)
returns table (token text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare m public.group_members; i public.group_invites;
begin
  perform private.lock_group(p_group_id);
  m := private.me(p_group_id);
  select * into i from public.group_invites gi where gi.group_id = p_group_id and gi.revoked_at is null;
  if found and (p_reset or i.expires_at <= now()) then
    update public.group_invites set revoked_at = now() where id = i.id;
    i := null;
  end if;
  if i.id is null then
    insert into public.group_invites (group_id, token, created_by_member_id)
      values (p_group_id, private.new_token(), m.id)
      returning * into i;
  end if;
  return query select i.token, i.expires_at;
end;
$$;

create or replace function private.valid_invite(p_token text)
returns public.group_invites
language plpgsql
security definer
set search_path = ''
as $$
declare i public.group_invites;
begin
  if (select auth.uid()) is null then perform private.fail('not-authenticated'); end if;
  select * into i from public.group_invites where token = p_token;
  if not found or i.revoked_at is not null then perform private.fail('invite-invalid'); end if;
  if i.expires_at <= now() then perform private.fail('invite-expired'); end if;
  return i;
end;
$$;

-- What the join screen shows: the group, who's in it and which placeholders can be claimed.
create or replace function public.preview_invite(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare i public.group_invites; g public.groups;
begin
  i := private.valid_invite(p_token);
  select * into g from public.groups where id = i.group_id;
  return jsonb_build_object(
    'group_id', g.id,
    'group_name', g.name,
    'group_type', g.type,
    'invited_by', (select display_name from public.group_members where id = i.created_by_member_id),
    'members', coalesce((select jsonb_agg(display_name order by joined_at, id) from public.group_members
                         where group_id = g.id and left_at is null and not placeholder), '[]'::jsonb),
    'placeholders', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', display_name) order by joined_at, id)
                              from public.group_members
                              where group_id = g.id and left_at is null and placeholder), '[]'::jsonb),
    'already_member', exists (select 1 from public.group_members where group_id = g.id
                              and user_id = (select auth.uid()) and left_at is null)
  );
end;
$$;

-- Join (or rejoin) a group, optionally as a placeholder ("This is me"). Returns the group id.
create or replace function public.accept_invite(p_token text, p_claim_member_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  i public.group_invites;
  v_existing public.group_members;
  v_name text;
  v_member uuid;
begin
  i := private.valid_invite(p_token);
  perform private.lock_group(i.group_id);
  select display_name into v_name from public.profiles where id = v_uid;
  select * into v_existing from public.group_members where group_id = i.group_id and user_id = v_uid;

  if found and v_existing.left_at is null then
    if p_claim_member_id is not null then perform private.fail('already-member'); end if;
    return i.group_id; -- already in: joining again is harmless
  end if;

  if p_claim_member_id is not null then
    if v_existing.id is not null then perform private.fail('already-member'); end if;
    update public.group_members
      set user_id = v_uid, placeholder = false, display_name = coalesce(v_name, display_name)
      where id = p_claim_member_id and group_id = i.group_id and placeholder and left_at is null
      returning id into v_member;
    if v_member is null then perform private.fail('placeholder-taken'); end if;
    insert into public.activity_events (group_id, actor_member_id, kind, entity_id, payload)
      values (i.group_id, v_member, 'member_claimed', v_member, jsonb_build_object('name', v_name));
  elsif v_existing.id is not null then
    -- came back after leaving: same member, same history
    update public.group_members set left_at = null, display_name = coalesce(v_name, display_name)
      where id = v_existing.id returning id into v_member;
    insert into public.activity_events (group_id, actor_member_id, kind, entity_id, payload)
      values (i.group_id, v_member, 'member_joined', v_member, jsonb_build_object('name', v_name));
  else
    insert into public.group_members (group_id, user_id, display_name)
      values (i.group_id, v_uid, coalesce(v_name, 'Me'))
      returning id into v_member;
    insert into public.activity_events (group_id, actor_member_id, kind, entity_id, payload)
      values (i.group_id, v_member, 'member_joined', v_member, jsonb_build_object('name', v_name));
  end if;
  return i.group_id;
end;
$$;

-- =====================================================================
-- Expenses (creator-only edit & delete, D6/D20/D21)
-- =====================================================================

-- p_splits: [{"member_id": "...", "share_minor": 1000, "percent_bp": 5000?}] — computed by
-- lib/money/shares.ts in the app, re-verified here. Idempotent on p_id (double-tap safe).
create or replace function public.create_expense(
  p_id uuid, p_group_id uuid, p_description text, p_amount_minor bigint, p_expense_date date,
  p_category text, p_paid_by uuid, p_split_method text, p_splits jsonb, p_notes text default null)
returns public.expenses
language plpgsql
security definer
set search_path = ''
as $$
declare g public.groups; m public.group_members; e public.expenses;
begin
  g := private.lock_group(p_group_id);
  m := private.me(p_group_id);
  select * into e from public.expenses where id = p_id;
  if found then
    if e.group_id = p_group_id and e.created_by_member_id = m.id then return e; end if;
    perform private.fail('not-found');
  end if;
  perform private.check_amount(p_amount_minor);
  perform private.require_active(p_group_id, array[p_paid_by]);
  insert into public.expenses (id, group_id, description, amount_minor, currency, category, expense_date,
                               paid_by_member_id, split_method, notes, created_by_member_id)
    values (p_id, p_group_id, btrim(p_description), p_amount_minor, g.currency, p_category,
            coalesce(p_expense_date, current_date), p_paid_by, p_split_method, nullif(btrim(p_notes), ''), m.id)
    returning * into e;
  perform private.write_splits(e, p_splits);
  return e;
end;
$$;

-- Overwrites the expense and replaces its splits. No history is kept. p_expected_updated_at is the
-- updated_at the edit screen loaded: if the expense was saved elsewhere meanwhile → 'stale'.
create or replace function public.update_expense(
  p_id uuid, p_expected_updated_at timestamptz, p_description text, p_amount_minor bigint,
  p_expense_date date, p_category text, p_paid_by uuid, p_split_method text, p_splits jsonb,
  p_notes text default null)
returns public.expenses
language plpgsql
security definer
set search_path = ''
as $$
declare v_group uuid; m public.group_members; e public.expenses; v_old uuid[];
begin
  select group_id into v_group from public.expenses where id = p_id;
  if not found then perform private.fail('not-found'); end if;
  perform private.lock_group(v_group);
  m := private.me(v_group);
  select * into e from public.expenses where id = p_id;
  if not found then perform private.fail('not-found'); end if;
  if e.created_by_member_id <> m.id then perform private.fail('not-creator'); end if;
  if e.updated_at <> p_expected_updated_at then perform private.fail('stale'); end if;

  select array_agg(member_id) into v_old from public.expense_splits where expense_id = p_id;
  perform private.require_active(v_group, e.paid_by_member_id || coalesce(v_old, '{}'));
  perform private.check_amount(p_amount_minor);
  perform private.require_active(v_group, array[p_paid_by]);

  delete from public.expense_splits where expense_id = p_id;
  update public.expenses
    set description = btrim(p_description), amount_minor = p_amount_minor,
        expense_date = coalesce(p_expense_date, expense_date), category = p_category,
        paid_by_member_id = p_paid_by, split_method = p_split_method,
        notes = nullif(btrim(p_notes), ''), updated_at = clock_timestamp()
    where id = p_id
    returning * into e;
  perform private.write_splits(e, p_splits);
  return e;
end;
$$;

-- Permanent (D20). Creator only; refused if someone involved has left (D21).
create or replace function public.delete_expense(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_group uuid; m public.group_members; e public.expenses; v_old uuid[];
begin
  select group_id into v_group from public.expenses where id = p_id;
  if not found then perform private.fail('not-found'); end if;
  perform private.lock_group(v_group);
  m := private.me(v_group);
  select * into e from public.expenses where id = p_id;
  if not found then perform private.fail('not-found'); end if;
  if e.created_by_member_id <> m.id then perform private.fail('not-creator'); end if;
  select array_agg(member_id) into v_old from public.expense_splits where expense_id = p_id;
  perform private.require_active(v_group, e.paid_by_member_id || coalesce(v_old, '{}'));
  delete from public.expenses where id = p_id;
end;
$$;

-- =====================================================================
-- Settlements (core feature: full or partial, never edited, cancel by recorder)
-- =====================================================================

create or replace function public.record_settlement(
  p_id uuid, p_group_id uuid, p_from uuid, p_to uuid, p_amount_minor bigint,
  p_settled_on date default null, p_note text default null)
returns public.settlements
language plpgsql
security definer
set search_path = ''
as $$
declare g public.groups; m public.group_members; s public.settlements; v_max bigint;
begin
  g := private.lock_group(p_group_id);
  m := private.me(p_group_id);
  select * into s from public.settlements where id = p_id;
  if found then
    if s.group_id = p_group_id and s.created_by_member_id = m.id then return s; end if;
    perform private.fail('not-found');
  end if;
  perform private.require_active(p_group_id, array[p_from, p_to]);
  if p_from = p_to then perform private.fail('same-person'); end if;
  if m.id <> p_from and m.id <> p_to then perform private.fail('not-involved'); end if;
  perform private.check_amount(p_amount_minor);
  -- D17: at most what `from` owes overall and what `to` is owed overall
  v_max := least(greatest(0, -private.net_of(p_group_id, p_from)), greatest(0, private.net_of(p_group_id, p_to)));
  if p_amount_minor > v_max then perform private.fail('over-limit', jsonb_build_object('max', v_max)); end if;
  insert into public.settlements (id, group_id, from_member_id, to_member_id, amount_minor, currency,
                                  settled_on, note, created_by_member_id)
    values (p_id, p_group_id, p_from, p_to, p_amount_minor, g.currency,
            coalesce(p_settled_on, current_date), nullif(btrim(p_note), ''), m.id)
    returning * into s;
  return s;
end;
$$;

create or replace function public.cancel_settlement(p_id uuid)
returns public.settlements
language plpgsql
security definer
set search_path = ''
as $$
declare v_group uuid; m public.group_members; s public.settlements;
begin
  select group_id into v_group from public.settlements where id = p_id;
  if not found then perform private.fail('not-found'); end if;
  perform private.lock_group(v_group);
  m := private.me(v_group);
  select * into s from public.settlements where id = p_id;
  if s.created_by_member_id <> m.id then perform private.fail('not-recorder'); end if;
  if s.cancelled_at is not null then perform private.fail('already-cancelled'); end if;
  perform private.require_active(v_group, array[s.from_member_id, s.to_member_id]);
  update public.settlements set cancelled_at = now(), cancelled_by_member_id = m.id
    where id = p_id returning * into s;
  return s;
end;
$$;

-- =====================================================================
-- Who may call what: signed-in users call the public functions; helpers stay internal.
-- =====================================================================

revoke execute on all functions in schema public from public, anon;
revoke execute on all functions in schema private from public, anon;
grant execute on function
  public.create_group(text, text, text, text),
  public.update_group(uuid, text, text, text, text),
  public.delete_group(uuid),
  public.add_placeholder_member(uuid, text),
  public.leave_group(uuid),
  public.remove_member(uuid),
  public.get_or_reset_invite(uuid, boolean),
  public.preview_invite(text),
  public.accept_invite(text, uuid),
  public.create_expense(uuid, uuid, text, bigint, date, text, uuid, text, jsonb, text),
  public.update_expense(uuid, timestamptz, text, bigint, date, text, uuid, text, jsonb, text),
  public.delete_expense(uuid),
  public.record_settlement(uuid, uuid, uuid, uuid, bigint, date, text),
  public.cancel_settlement(uuid)
to authenticated;
grant execute on function private.my_group_ids(), private.is_group_member(uuid) to authenticated;
