-- Persistent storage for Decision Compass (applied to the "decisioncompass" Supabase project).
-- Imported datasets: full document plus its light metadata (for fast listing).
create table public.datasets (
  id text primary key check (id ~ '^[a-z0-9-]{3,64}$'),
  meta jsonb not null,
  doc jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index datasets_created_idx on public.datasets ((meta->>'createdAt') desc);

-- User-added knowledge-base chunks (single row holding the chunk array).
create table public.user_kb (
  id smallint primary key default 1 check (id = 1),
  chunks jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- Server-only access: RLS on with no policies, so only the server key (used by the app server) can read/write.
alter table public.datasets enable row level security;
alter table public.user_kb enable row level security;

-- Private bucket for original uploaded documents.
insert into storage.buckets (id, name, public, file_size_limit)
values ('uploads', 'uploads', false, 52428800)
on conflict (id) do nothing;
