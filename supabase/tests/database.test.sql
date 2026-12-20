-- Quetro database tests (docs/DATA_MODEL.md §7 "Automated RLS tests").
-- Signs in as different fake users, replays the money scenarios from lib/money/ledger.ts and checks
-- every rule and access policy. Runs inside one transaction that is rolled back: nothing is kept.
-- Run: scripts/db-test.sh <project-ref>

-- Fake accounts. Creating them runs the real signup trigger, which creates their profiles.
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
  ('a0000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sofi@example.test', '{"display_name":"Sofi"}'),
  ('a0000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mateo@example.test', '{"display_name":"Mateo"}'),
  ('a0000000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'outsider@example.test', '{}'),
  ('a0000000-0000-4000-8000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'lucia@example.test', '{"display_name":"Lucía"}');

do $test$
declare
  sofi_u uuid := 'a0000000-0000-4000-8000-000000000001';
  mateo_u uuid := 'a0000000-0000-4000-8000-000000000002';
  out_u uuid := 'a0000000-0000-4000-8000-000000000003';
  lucia_u uuid := 'a0000000-0000-4000-8000-000000000004';
  e1 uuid := 'e0000000-0000-4000-8000-000000000001';
  e2 uuid := 'e0000000-0000-4000-8000-000000000002';
  e3 uuid := 'e0000000-0000-4000-8000-000000000003';
  e4 uuid := 'e0000000-0000-4000-8000-000000000004';
  s1 uuid := '50000000-0000-4000-8000-000000000001';
  s2 uuid := '50000000-0000-4000-8000-000000000002';
  s3 uuid := '50000000-0000-4000-8000-000000000003';
  g uuid; trip uuid; g3 uuid;
  sofi uuid; mateo uuid; t_sofi uuid; t_mateo uuid; t_lucia uuid; tomi uuid;
  tok text; tok2 text; v_ts timestamptz; v_json jsonb; v_n bigint; v_txt text;
begin
  -- ===================== profiles =====================
  perform qt.login(sofi_u);
  perform qt.eq('signup creates a profile', (select display_name from public.profiles), 'Sofi');
  perform qt.eq('cannot read other people''s profiles', (select display_name from public.profiles where id = out_u), null::text);
  perform qt.login(out_u);
  perform qt.eq('a nameless signup gets the email name', (select display_name from public.profiles), 'outsider');

  -- ===================== the couple example (PRODUCT_SPEC §3.8, DATA_MODEL §4.2b) =====================
  perform qt.login(sofi_u);
  g := (public.create_group('Mateo & Sofi', 'couple', 'ars')).id;
  sofi := (select id from public.group_members where group_id = g);
  perform qt.eq('creator is the owner', (select role from public.group_members where id = sofi), 'owner');
  tok := (select token from public.get_or_reset_invite(g));
  perform qt.eq('the invite link stays the same until reset', (select token from public.get_or_reset_invite(g)), tok);

  perform qt.login(mateo_u);
  v_json := public.preview_invite(tok);
  perform qt.eq('join screen shows the group', v_json ->> 'group_name', 'Mateo & Sofi');
  perform qt.eq('join screen shows who invited', v_json ->> 'invited_by', 'Sofi');
  perform qt.eq('accept_invite joins the group', public.accept_invite(tok), g);
  perform qt.eq('joining twice is harmless', public.accept_invite(tok), g);
  mateo := (select id from public.group_members where group_id = g and user_id = mateo_u);

  perform qt.login(sofi_u);
  perform public.create_expense(e1, g, 'Groceries', 200000, '2026-12-01', 'groceries', sofi, 'equal',
                                jsonb_build_array(qt.split(sofi, 100000), qt.split(mateo, 100000)));
  perform qt.eq('expense takes the group currency', (select currency from public.expenses where id = e1), 'ARS');
  perform qt.eq('Sofi is owed $1,000', qt.net(sofi), 100000::bigint);
  perform qt.eq('Mateo owes $1,000', qt.net(mateo), -100000::bigint);
  perform public.create_expense(e1, g, 'Groceries', 200000, '2026-12-01', 'groceries', sofi, 'equal',
                                jsonb_build_array(qt.split(sofi, 100000), qt.split(mateo, 100000)));
  perform qt.eq('re-sending the same expense is idempotent', (select count(*) from public.expenses), 1::bigint);

  perform qt.login(mateo_u);
  perform public.record_settlement(s1, g, mateo, sofi, 60000, '2026-12-05', 'Bank transfer');
  perform qt.eq('partial settlement: Mateo owes $400', qt.net(mateo), -40000::bigint);
  perform qt.eq('the original expense is untouched', (select amount_minor from public.expenses where id = e1), 200000::bigint);
  perform qt.refused('cannot pay back more than owed', format(
    'select public.record_settlement(%L, %L, %L, %L, 50000)', s2, g, mateo, sofi), 'over-limit', '{"max": 40000}');
  perform qt.refused('cannot settle with yourself', format(
    'select public.record_settlement(%L, %L, %L, %L, 100)', s2, g, mateo, mateo), 'same-person');
  perform qt.refused('settlement amount must be positive', format(
    'select public.record_settlement(%L, %L, %L, %L, 0)', s2, g, mateo, sofi), 'amount-not-positive');

  -- only the creator edits or deletes (D6)
  v_ts := (select updated_at from public.expenses where id = e1);
  perform qt.refused('someone else cannot edit my expense', format(
    'select public.update_expense(%L, %L, %L, 100000, null, %L, %L, %L, %L)', e1, v_ts, 'Hack', 'other', mateo, 'equal',
    jsonb_build_array(qt.split(mateo, 100000))), 'not-creator');
  perform qt.refused('someone else cannot delete my expense', format('select public.delete_expense(%L)', e1), 'not-creator');

  -- editing after a partial settlement (DATA_MODEL §4.3b): $2,000 → $1,000
  perform qt.login(sofi_u);
  perform public.update_expense(e1, v_ts, 'Groceries', 100000, '2026-12-01', 'groceries', sofi, 'equal',
                                jsonb_build_array(qt.split(sofi, 50000), qt.split(mateo, 50000)));
  perform qt.eq('after the edit Sofi owes $100', qt.net(sofi), -10000::bigint);
  perform qt.eq('after the edit Mateo is owed $100', qt.net(mateo), 10000::bigint);
  perform qt.eq('the edit overwrites (no history rows)', (select count(*) from public.expense_splits where expense_id = e1), 2::bigint);
  perform qt.eq('the settlement is untouched by the edit', (select amount_minor from public.settlements where id = s1), 60000::bigint);
  perform qt.refused('a save from a stale screen is refused', format(
    'select public.update_expense(%L, %L, %L, 100000, null, %L, %L, %L, %L)', e1, v_ts, 'Old', 'other', sofi, 'equal',
    jsonb_build_array(qt.split(sofi, 50000), qt.split(mateo, 50000))), 'stale');

  -- split validation
  perform qt.refused('exact amounts must add up', format(
    'select public.create_expense(%L, %L, %L, 1000, null, %L, %L, %L, %L)', e2, g, 'Taxi', 'transport', sofi, 'exact',
    jsonb_build_array(qt.split(sofi, 300), qt.split(mateo, 600))), 'exact-mismatch', '{"remaining": 100}');
  perform qt.refused('percentages must total 100%', format(
    'select public.create_expense(%L, %L, %L, 1001, null, %L, %L, %L, %L)', e2, g, 'Taxi', 'transport', sofi, 'percent',
    jsonb_build_array(qt.split(sofi, 500, 4999), qt.split(mateo, 501, 5000))), 'percent-mismatch', '{"remainingBp": 1}');
  perform qt.refused('equal split must really be equal', format(
    'select public.create_expense(%L, %L, %L, 1000, null, %L, %L, %L, %L)', e2, g, 'Taxi', 'transport', sofi, 'equal',
    jsonb_build_array(qt.split(sofi, 700), qt.split(mateo, 300))), 'split-invalid');
  perform qt.refused('percent shares must match their percentage', format(
    'select public.create_expense(%L, %L, %L, 1000, null, %L, %L, %L, %L)', e2, g, 'Taxi', 'transport', sofi, 'percent',
    jsonb_build_array(qt.split(sofi, 900, 5000), qt.split(mateo, 100, 5000))), 'split-invalid');
  perform qt.refused('no negative shares', format(
    'select public.create_expense(%L, %L, %L, 1000, null, %L, %L, %L, %L)', e2, g, 'Taxi', 'transport', sofi, 'exact',
    jsonb_build_array(qt.split(sofi, 1100), qt.split(mateo, -100))), 'negative-share');
  perform qt.refused('amounts have a maximum', format(
    'select public.create_expense(%L, %L, %L, 100000000000, null, %L, %L, %L, %L)', e2, g, 'Yacht', 'other', sofi, 'equal',
    jsonb_build_array(qt.split(sofi, 100000000000))), 'amount-too-large');
  perform qt.refused('someone listed twice is refused', format(
    'select public.create_expense(%L, %L, %L, 1000, null, %L, %L, %L, %L)', e2, g, 'Taxi', 'transport', sofi, 'exact',
    jsonb_build_array(qt.split(sofi, 500), qt.split(sofi, 500))), 'split-invalid');
  perform public.create_expense(e2, g, 'Taxi', 1001, null, 'transport', sofi, 'percent',
    jsonb_build_array(qt.split(sofi, 334, 3333), qt.split(mateo, 667, 6667)));
  perform qt.eq('percent split keeps the percentages', (select percent_bp from public.expense_splits where expense_id = e2 and member_id = mateo), 6667);
  perform qt.eq('nets always add up to zero', (select sum(net_minor) from public.group_member_balances where group_id = g), 0::numeric);
  perform public.delete_expense(e2);
  perform qt.eq('delete is permanent, splits go with it', (select count(*) from public.expense_splits where expense_id = e2), 0::bigint);

  -- cancelling a settlement (D19): recorder only, once, stays in history
  perform qt.refused('only the recorder can cancel', format('select public.cancel_settlement(%L)', s1), 'not-recorder');
  perform qt.login(mateo_u);
  perform public.cancel_settlement(s1);
  perform qt.eq('cancelled settlement no longer counts', qt.net(mateo), -50000::bigint);
  perform qt.eq('cancelled settlement stays in history', (select count(*) from public.group_feed where kind = 'settlement' and cancelled_at is not null), 1::bigint);
  perform qt.refused('cannot cancel twice', format('select public.cancel_settlement(%L)', s1), 'already-cancelled');
  perform qt.refused('cannot leave while owing', format('select public.leave_group(%L)', g), 'balance-not-zero', '{"net": -50000}');
  perform qt.eq('settled up after paying in full', (select (public.record_settlement(s2, g, mateo, sofi, 50000)).amount_minor), 50000::bigint);
  perform qt.eq('Mateo is settled up', qt.net(mateo), 0::bigint);

  -- ===================== the outsider sees nothing (RLS) =====================
  perform qt.login(out_u);
  perform qt.eq('outsider: groups', (select count(*) from public.groups), 0::bigint);
  perform qt.eq('outsider: members', (select count(*) from public.group_members), 0::bigint);
  perform qt.eq('outsider: expenses', (select count(*) from public.expenses), 0::bigint);
  perform qt.eq('outsider: splits', (select count(*) from public.expense_splits), 0::bigint);
  perform qt.eq('outsider: settlements', (select count(*) from public.settlements), 0::bigint);
  perform qt.eq('outsider: activity', (select count(*) from public.activity_events), 0::bigint);
  perform qt.eq('outsider: balances view', (select count(*) from public.group_member_balances), 0::bigint);
  perform qt.eq('outsider: my balances view', (select count(*) from public.my_group_balances), 0::bigint);
  perform qt.eq('outsider: feed view', (select count(*) from public.group_feed), 0::bigint);
  perform qt.eq('outsider: other profiles', (select count(*) from public.profiles where id <> out_u), 0::bigint);
  perform qt.refused('invite tokens are never readable', 'select count(*) from public.group_invites', '42501');
  perform qt.refused('outsider cannot add expenses', format(
    'select public.create_expense(%L, %L, %L, 1000, null, %L, %L, %L, %L)', e3, g, 'X', 'other', sofi, 'equal',
    jsonb_build_array(qt.split(sofi, 1000))), 'not-found');
  perform qt.refused('outsider cannot record settlements', format(
    'select public.record_settlement(%L, %L, %L, %L, 1)', s3, g, sofi, mateo), 'not-found');
  perform qt.refused('outsider cannot delete expenses', format('select public.delete_expense(%L)', e1), 'not-found');
  perform qt.refused('outsider cannot cancel settlements', format('select public.cancel_settlement(%L)', s2), 'not-found');
  perform qt.refused('outsider cannot rename the group', format(
    'select public.update_group(%L, %L, %L, %L)', g, 'Mine', 'other', 'ARS'), 'not-found');
  perform qt.refused('outsider cannot get the invite link', format('select public.get_or_reset_invite(%L)', g), 'not-found');
  perform qt.refused('outsider cannot add people', format('select public.add_placeholder_member(%L, %L)', g, 'Bot'), 'not-found');

  -- ===================== nobody writes tables directly =====================
  perform qt.login(sofi_u);
  perform qt.refused('no direct expense inserts', format(
    'insert into public.expenses (group_id, description, amount_minor, currency, paid_by_member_id, split_method, created_by_member_id) values (%L, %L, 1, %L, %L, %L, %L)',
    g, 'x', 'ARS', sofi, 'equal', sofi), '42501');
  perform qt.refused('no direct expense updates', format('update public.expenses set amount_minor = 1 where id = %L', e1), '42501');
  perform qt.refused('no direct settlement updates', format('update public.settlements set amount_minor = 1 where id = %L', s2), '42501');
  perform qt.refused('no direct settlement deletes', format('delete from public.settlements where id = %L', s2), '42501');
  perform qt.refused('no direct membership changes', format('update public.group_members set role = %L where id = %L', 'owner', mateo), '42501');
  perform qt.refused('profile id cannot change', format('update public.profiles set id = %L', out_u), '42501');
  update public.profiles set display_name = 'Sofía' where id = sofi_u;
  perform qt.eq('renaming yourself renames you in your groups', (select display_name from public.group_members where id = sofi), 'Sofía');
  update public.profiles set display_name = 'Hacked' where id = mateo_u;
  perform qt.eq('cannot rename someone else', (select display_name from public.group_members where id = mateo), 'Mateo');

  perform qt.anon();
  perform qt.refused('signed out: no data', 'select count(*) from public.expenses', '42501');
  perform qt.refused('signed out: no functions', format('select public.preview_invite(%L)', tok), '42501');

  -- even the admin can't rewrite a settlement or break the money invariant
  perform qt.admin();
  perform qt.refused('settlements are immutable', format('update public.settlements set amount_minor = 1 where id = %L', s2), 'settlement-immutable');
  perform qt.refused('settlements are never deleted', format('delete from public.settlements where id = %L', s2), 'settlement-immutable');
  perform qt.refused('a cancellation cannot be undone', format('update public.settlements set cancelled_at = null, cancelled_by_member_id = null where id = %L', s1), 'settlement-immutable');
  perform qt.refused('an expense cannot change owner', format('update public.expenses set created_by_member_id = %L where id = %L', mateo, e1), 'immutable-field');
  perform qt.refused('splits must add up at commit', format(
    'update public.expense_splits set share_minor = 1 where expense_id = %L and member_id = %L; set constraints all immediate',
    e1, mateo), 'exact-mismatch');

  -- ===================== a trip with a placeholder and a member who leaves =====================
  perform qt.login(sofi_u);
  trip := (public.create_group('Bariloche weekend', 'trip', 'ARS')).id;
  t_sofi := (select id from public.group_members where group_id = trip);
  tomi := (public.add_placeholder_member(trip, 'Tomi')).id;
  tok2 := (select token from public.get_or_reset_invite(trip));
  perform qt.login(mateo_u);
  perform public.accept_invite(tok2);
  t_mateo := (select id from public.group_members where group_id = trip and user_id = mateo_u);
  perform qt.login(lucia_u);
  v_json := public.preview_invite(tok2);
  perform qt.eq('join screen lists placeholders', v_json -> 'placeholders' -> 0 ->> 'name', 'Tomi');
  perform public.accept_invite(tok2);
  t_lucia := (select id from public.group_members where group_id = trip and user_id = lucia_u);

  perform qt.login(mateo_u);
  perform public.create_expense(e3, trip, 'Cabin', 900000, '2026-12-10', 'travel', t_mateo, 'equal',
    jsonb_build_array(qt.split(t_mateo, 225000), qt.split(t_sofi, 225000), qt.split(tomi, 225000), qt.split(t_lucia, 225000)));
  perform qt.login(sofi_u);
  perform qt.refused('the owner cannot delete others'' expenses', format('select public.delete_expense(%L)', e3), 'not-creator');
  perform qt.refused('only the people involved record a settlement', format(
    'select public.record_settlement(%L, %L, %L, %L, 1000)', s3, trip, t_lucia, t_mateo), 'not-involved');
  perform qt.refused('people from another group are refused', format(
    'select public.create_expense(%L, %L, %L, 1000, null, %L, %L, %L, %L)', e4, g, 'X', 'other', sofi, 'equal',
    jsonb_build_array(qt.split(t_lucia, 1000))), 'unknown-member');
  perform qt.refused('the owner cannot remove someone who owes', format('select public.remove_member(%L)', t_lucia), 'balance-not-zero');

  -- Lucía pays back in full and leaves
  perform qt.login(lucia_u);
  perform public.record_settlement(s3, trip, t_lucia, t_mateo, 225000);
  perform public.leave_group(trip);
  perform qt.eq('a member who left loses access', (select count(*) from public.expenses), 0::bigint);
  perform qt.refused('a member who left cannot cancel', format('select public.cancel_settlement(%L)', s3), 'not-found');

  perform qt.login(mateo_u);
  v_ts := (select updated_at from public.expenses where id = e3);
  perform qt.refused('cannot edit an expense involving someone who left (D21)', format(
    'select public.update_expense(%L, %L, %L, 900000, null, %L, %L, %L, %L)', e3, v_ts, 'Cabin', 'travel', t_mateo, 'equal',
    jsonb_build_array(qt.split(t_mateo, 450000), qt.split(t_sofi, 450000))), 'member-left');
  perform qt.refused('cannot delete an expense involving someone who left (D21)', format('select public.delete_expense(%L)', e3), 'member-left');
  perform qt.refused('cannot add someone who left to a new expense', format(
    'select public.create_expense(%L, %L, %L, 1000, null, %L, %L, %L, %L)', e4, trip, 'X', 'other', t_mateo, 'equal',
    jsonb_build_array(qt.split(t_lucia, 1000))), 'member-left', jsonb_build_object('memberId', t_lucia));
  perform qt.eq('history keeps the person who left', (select display_name from public.group_members where id = t_lucia), 'Lucía');

  -- Lucía comes back and claims nobody; then a new account claims Tomi
  perform qt.login(lucia_u);
  perform public.accept_invite(tok2);
  perform qt.eq('rejoining reuses the same member', (select id from public.group_members where group_id = trip and user_id = lucia_u), t_lucia);
  perform qt.refused('a member cannot also claim a placeholder', format('select public.accept_invite(%L, %L)', tok2, tomi), 'already-member');
  perform qt.login(out_u);
  perform qt.eq('claiming a placeholder joins as them', public.accept_invite(tok2, tomi), trip);
  perform qt.eq('the claimer inherits the placeholder''s balance', qt.net(tomi), -225000::bigint);
  perform qt.eq('claimed member is no longer a placeholder', (select placeholder from public.group_members where id = tomi), false);

  -- resetting the link kills the old one
  perform qt.login(sofi_u);
  perform qt.check('reset gives a new link', (select token from public.get_or_reset_invite(trip, true)) <> tok2);
  perform qt.login(lucia_u);
  perform qt.refused('an old link stops working after reset', format('select public.preview_invite(%L)', tok2), 'invite-invalid');
  perform qt.refused('made-up links do not work', format('select public.preview_invite(%L)', 'nope'), 'invite-invalid');

  -- currency locks after the first expense; any member may rename
  perform qt.login(mateo_u);
  perform qt.refused('currency is locked once there is history', format(
    'select public.update_group(%L, %L, %L, %L)', trip, 'Bariloche', 'trip', 'USD'), 'currency-locked');
  perform qt.eq('any member can rename the group', (public.update_group(trip, 'Bariloche ❄️', 'trip', 'ARS')).name, 'Bariloche ❄️');
  perform qt.refused('only the owner can delete the group', format('select public.delete_group(%L)', trip), 'not-owner');
  perform qt.login(sofi_u);
  perform qt.refused('cannot delete a group with open debts', format('select public.delete_group(%L)', trip), 'group-not-settled');
  perform qt.eq('trip nets add up to zero', (select sum(net_minor) from public.group_member_balances where group_id = trip), 0::numeric);

  -- ===================== ownership passes on; settled groups can be deleted =====================
  g3 := (public.create_group('Flat', 'apartment', 'USD')).id;
  tok := (select token from public.get_or_reset_invite(g3));
  perform qt.login(mateo_u);
  perform public.accept_invite(tok);
  perform qt.login(sofi_u);
  perform public.leave_group(g3);
  perform qt.login(mateo_u);
  perform qt.eq('when the owner leaves, the next member becomes owner',
    (select role from public.group_members where group_id = g3 and user_id = mateo_u), 'owner');
  perform qt.eq('currency can change while there is no history', (public.update_group(g3, 'Flat', 'apartment', 'EUR')).currency, 'EUR');
  perform public.delete_group(g3);
  perform qt.eq('the owner can delete a settled group', (select count(*) from public.groups where id = g3), 0::bigint);

  -- the couple group (with a cancelled settlement in it) can be deleted once settled
  perform qt.login(sofi_u);
  v_n := (select count(*) from public.group_member_balances where group_id = g and net_minor <> 0);
  perform qt.eq('the couple group is settled', v_n, 0::bigint);
  perform public.delete_group(g);
  perform qt.eq('deleting a group removes its settlements too', (select count(*) from public.settlements where group_id = g), 0::bigint);

  -- ===================== deleting an account keeps the history =====================
  perform qt.admin();
  delete from auth.users where id = out_u; -- the account that claimed Tomi
  perform qt.eq('deleted account shows as Former member', (select display_name from public.group_members where id = tomi), 'Former member');
  perform qt.check('deleted account leaves the group', (select left_at is not null and user_id is null from public.group_members where id = tomi));
  perform qt.eq('balances are intact after account deletion', (select sum(net_minor) from public.group_member_balances where group_id = trip), 0::numeric);
  perform qt.eq('the expense involving them is still there', (select count(*) from public.expenses where id = e3), 1::bigint);
end;
$test$;
