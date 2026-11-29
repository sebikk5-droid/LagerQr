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
