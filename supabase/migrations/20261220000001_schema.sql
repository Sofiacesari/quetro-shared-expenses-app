-- Quetro schema: tables, constraints and indexes (docs/DATA_MODEL.md §3).
-- Money is always bigint minor units (cents). Members, not users, own financial records.

-- Internal helpers live in "private", which the public Data API does not expose.
create schema if not exists private;

-- ---------- reference data ----------
create table public.currencies (
  code char(3) primary key,
  minor_units smallint not null check (minor_units between 0 and 3),
  name text not null
);

insert into public.currencies (code, minor_units, name) values
  ('ARS', 2, 'Argentine peso'),
  ('USD', 2, 'US dollar'),
  ('EUR', 2, 'Euro'),
  ('BRL', 2, 'Brazilian real'),
  ('UYU', 2, 'Uruguayan peso'),
  ('MXN', 2, 'Mexican peso'),
  ('GBP', 2, 'British pound'),
  ('CLP', 0, 'Chilean peso');

-- ---------- people ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  avatar_url text,
  locale text not null default 'es-AR' check (locale in ('es-AR', 'en-US', 'es-ES', 'en-GB', 'pt-BR')),
  default_currency char(3) not null default 'ARS' references public.currencies (code),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- groups ----------
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 50),
  type text not null default 'other'
    check (type in ('couple', 'friends', 'trip', 'apartment', 'holidays', 'other')),
  currency char(3) not null references public.currencies (code),
  cover text check (cover is null or char_length(cover) <= 40),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  -- null for placeholders ("Tomi" before he signs up) and for deleted accounts
  user_id uuid references public.profiles (id) on delete set null,
  placeholder boolean not null default false,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  -- lets other tables prove "this member belongs to the same group" with a plain foreign key
  unique (group_id, id),
  check (not (placeholder and user_id is not null)),
  check (not (placeholder and role = 'owner'))
);

create unique index group_members_one_membership_per_user
  on public.group_members (group_id, user_id) where user_id is not null;
create unique index group_members_one_active_owner
  on public.group_members (group_id) where role = 'owner' and left_at is null;
create index group_members_my_groups on public.group_members (user_id) where left_at is null;

-- One active invite link per group (simplicity pass, IMPLEMENTATION_PLAN §2.1).
-- The table has no access policies: tokens are only reachable through the invite functions.
create table public.group_invites (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  -- 32 random bytes, base64url. Readable only through the invite functions (no access policy).
  token text not null unique check (char_length(token) >= 43),
  created_by_member_id uuid not null,
  expires_at timestamptz not null default now() + interval '7 days',
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (group_id, created_by_member_id) references public.group_members (group_id, id) deferrable initially deferred
);
create unique index group_invites_one_active on public.group_invites (group_id) where revoked_at is null;

-- ---------- money ----------
-- Links to group_members are checked at commit ("deferrable initially deferred"), so deleting a
-- whole group can remove members, expenses and settlements in one go. Members are never deleted
-- on their own: leaving only sets left_at.
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  description text not null check (char_length(btrim(description)) between 1 and 80),
  amount_minor bigint not null check (amount_minor > 0 and amount_minor <= 99999999999),
  currency char(3) not null references public.currencies (code),
  category text not null default 'other' check (category in (
    'food', 'groceries', 'transport', 'travel', 'home', 'entertainment', 'shopping', 'health', 'other')),
  expense_date date not null default current_date,
  paid_by_member_id uuid not null,
  split_method text not null check (split_method in ('equal', 'exact', 'percent')),
  notes text check (notes is null or char_length(notes) <= 500),
  -- ownership: only this member may edit or delete the expense (D6). Never changes.
  created_by_member_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(), -- internal: stale-save protection only
  unique (id, group_id),
  foreign key (group_id, paid_by_member_id) references public.group_members (group_id, id) deferrable initially deferred,
  foreign key (group_id, created_by_member_id) references public.group_members (group_id, id) deferrable initially deferred
);
create index expenses_group_date on public.expenses (group_id, expense_date desc, id);
create index expenses_creator on public.expenses (created_by_member_id);
create index expenses_payer on public.expenses (paid_by_member_id);

create table public.expense_splits (
  expense_id uuid not null,
  group_id uuid not null,
  member_id uuid not null,
  -- >= 0: a percent split of a tiny amount can round someone to 0 while keeping their %
  share_minor bigint not null check (share_minor >= 0),
  percent_bp integer check (percent_bp between 1 and 10000),
  primary key (expense_id, member_id),
  foreign key (expense_id, group_id) references public.expenses (id, group_id) on delete cascade,
  foreign key (group_id, member_id) references public.group_members (group_id, id) deferrable initially deferred
);
create index expense_splits_member on public.expense_splits (member_id);

create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  from_member_id uuid not null, -- who paid back
  to_member_id uuid not null,   -- who received
  amount_minor bigint not null check (amount_minor > 0 and amount_minor <= 99999999999),
  currency char(3) not null references public.currencies (code),
  settled_on date not null default current_date,
  note text check (note is null or char_length(note) <= 200),
  created_by_member_id uuid not null,
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_by_member_id uuid,
  check (from_member_id <> to_member_id),
  check ((cancelled_at is null) = (cancelled_by_member_id is null)),
  foreign key (group_id, from_member_id) references public.group_members (group_id, id) deferrable initially deferred,
  foreign key (group_id, to_member_id) references public.group_members (group_id, id) deferrable initially deferred,
  foreign key (group_id, created_by_member_id) references public.group_members (group_id, id) deferrable initially deferred,
  foreign key (group_id, cancelled_by_member_id) references public.group_members (group_id, id) deferrable initially deferred
);
create index settlements_group_date on public.settlements (group_id, settled_on desc);
create index settlements_from on public.settlements (from_member_id);
create index settlements_to on public.settlements (to_member_id);

-- Membership & group events only (expenses/settlements are read from their own tables).
create table public.activity_events (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.groups (id) on delete cascade,
  actor_member_id uuid,
  kind text not null check (kind in (
    'member_joined', 'member_left', 'member_removed', 'member_claimed', 'member_added', 'group_updated')),
  entity_id uuid,
  payload jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index activity_events_group on public.activity_events (group_id, id desc);
