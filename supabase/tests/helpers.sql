-- Shared test helpers, loaded by scripts/db-test.sh before each test file, inside a transaction
-- that is always rolled back.
create schema qt;
create table qt.results (n serial primary key, label text not null, pass boolean not null, info text);
grant usage on schema qt to authenticated, anon;
grant insert, select on qt.results to authenticated, anon;
grant usage on sequence qt.results_n_seq to authenticated, anon;

create function qt.check(p_label text, p_pass boolean, p_info text default null) returns void
language sql as $$ insert into qt.results (label, pass, info) values (p_label, coalesce(p_pass, false), p_info) $$;

create function qt.eq(p_label text, p_actual anyelement, p_expected anyelement) returns void
language sql as $$
  select qt.check(p_label, p_actual is not distinct from p_expected,
                  format('expected %s, got %s', p_expected, p_actual))
$$;

-- Runs a statement and expects it to be refused with an error code (our codes) or SQLSTATE.
-- p_detail, when given, must be contained in the error's JSON detail, e.g. '{"max": 40000}'.
-- Expects a statement to succeed ('ok') or to be refused with a given code.
create function qt.expect(p_label text, p_sql text, p_code text) returns void
language plpgsql as $$
declare v_msg text; v_state text;
begin
  execute p_sql;
  perform qt.check(p_label, p_code = 'ok', 'was allowed, expected ' || p_code);
exception when others then
  get stacked diagnostics v_msg = message_text, v_state = returned_sqlstate;
  perform qt.check(p_label, v_msg = p_code, format('expected %s, got %s (%s)', p_code, v_msg, v_state));
end;
$$;

create function qt.refused(p_label text, p_sql text, p_code text, p_detail jsonb default null) returns void
language plpgsql as $$
declare v_msg text; v_state text; v_detail text;
begin
  execute p_sql;
  perform qt.check(p_label, false, 'was allowed, expected ' || p_code);
exception when others then
  get stacked diagnostics v_msg = message_text, v_state = returned_sqlstate, v_detail = pg_exception_detail;
  perform qt.check(p_label,
    (v_msg = p_code or v_state = p_code)
      and (p_detail is null or (v_detail <> '' and v_detail::jsonb @> p_detail)),
    format('got %s (%s) %s', v_msg, v_state, v_detail));
end;
$$;

-- Become a signed-in user (as the app would after login), signed-out (anon), or the admin again.
create function qt.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
create function qt.anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('role', 'anon', true);
end;
$$;
create function qt.admin() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end;
$$;

-- Net balance of a member, read through the security_invoker view (so as the current user).
create function qt.net(p_member uuid) returns bigint language sql as $$
  select net_minor from public.group_member_balances where member_id = p_member
$$;
create function qt.split(p_member uuid, p_share bigint, p_bp int default null) returns jsonb language sql as $$
  select jsonb_strip_nulls(jsonb_build_object('member_id', p_member, 'share_minor', p_share, 'percent_bp', p_bp))
$$;

grant execute on all functions in schema qt to authenticated, anon;
