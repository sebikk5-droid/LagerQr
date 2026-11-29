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
  unit text not null default 'szt',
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
