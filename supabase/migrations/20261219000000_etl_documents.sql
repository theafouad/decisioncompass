-- ETL configuration and history (connections, pipelines, runs) as JSON documents.
-- Connection passwords inside `doc` are AES-256-GCM ciphertext (key: ETL_SECRET on the app server), never plain text.
create table public.app_docs (
  collection text not null check (collection in ('etl_connections', 'etl_pipelines', 'etl_runs')),
  id text not null check (id ~ '^[a-z0-9-]{3,80}$'),
  doc jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);
create index app_docs_recent_idx on public.app_docs (collection, updated_at desc);

-- Server-only access, like the other tables: RLS on with no policies.
alter table public.app_docs enable row level security;
