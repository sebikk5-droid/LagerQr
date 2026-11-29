/** Embedded so Vercel serverless does not depend on a migrations/ folder on disk. */
export const SCHEMA_MIGRATIONS: { name: string; sql: string }[] = [
  {
    name: "001_inventory.sql",
    sql: `
create table if not exists shelves (
  id text primary key,
  name text not null,
  location text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists boxes (
  id text primary key,
  shelf_id text not null references shelves(id) on delete cascade,
  code text not null unique,
  name text not null,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists boxes_shelf_id_idx on boxes(shelf_id);
create index if not exists boxes_code_idx on boxes(code);

create table if not exists parts (
  id text primary key,
  box_id text not null references boxes(id) on delete cascade,
  name text not null,
  sku text not null default '',
  quantity numeric not null default 0,
  unit text not null default 'Stk',
  notes text not null default '',
  updated_at timestamptz not null default now()
);

create index if not exists parts_box_id_idx on parts(box_id);

create table if not exists adjustments (
  id text primary key,
  part_id text not null references parts(id) on delete cascade,
  old_quantity numeric not null,
  new_quantity numeric not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists adjustments_part_id_idx on adjustments(part_id);
`,
  },
  {
    name: "002_auth.sql",
    sql: `
create table if not exists access_sessions (
  token_hash text primary key,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  last_seen_at timestamptz not null default now()
);

create index if not exists access_sessions_expires_idx
  on access_sessions (expires_at);

create table if not exists auth_attempts (
  id text primary key,
  client_key text not null,
  kind text not null,
  created_at timestamptz not null default now()
);

create index if not exists auth_attempts_client_created_idx
  on auth_attempts (client_key, kind, created_at);
`,
  },
  {
    name: "003_shelf_parts.sql",
    sql: `
alter table parts add column if not exists shelf_id text references shelves(id) on delete cascade;

update parts p
set shelf_id = b.shelf_id
from boxes b
where p.box_id = b.id
  and (p.shelf_id is null or p.shelf_id = '');

alter table parts alter column box_id drop not null;

create index if not exists parts_shelf_id_idx on parts(shelf_id);
`,
  },
  {
    name: "004_shelf_codes.sql",
    sql: `
alter table shelves add column if not exists code text;

with numbered as (
  select id, row_number() over (order by created_at asc, name asc) as n
  from shelves
  where code is null or code = ''
)
update shelves s
set code = 'REGAL-' || lpad(numbered.n::text, 2, '0')
from numbered
where s.id = numbered.id;

create unique index if not exists shelves_code_idx on shelves (code);
`,
  },
  {
    name: "005_part_codes.sql",
    sql: `
alter table parts add column if not exists code text;

with numbered as (
  select id, row_number() over (order by updated_at asc, name asc) as n
  from parts
  where code is null or code = ''
)
update parts p
set code = 'TEIL-' || lpad(numbered.n::text, 2, '0')
from numbered
where p.id = numbered.id;

create unique index if not exists parts_code_idx on parts (code);
`,
  },
];
