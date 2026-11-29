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
