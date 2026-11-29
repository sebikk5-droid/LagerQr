alter table parts add column if not exists shelf_id text references shelves(id) on delete cascade;

update parts p
set shelf_id = b.shelf_id
from boxes b
where p.box_id = b.id
  and (p.shelf_id is null or p.shelf_id = '');

alter table parts alter column box_id drop not null;

create index if not exists parts_shelf_id_idx on parts(shelf_id);
