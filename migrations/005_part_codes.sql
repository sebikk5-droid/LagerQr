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
