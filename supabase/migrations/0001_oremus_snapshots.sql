-- Oremus optional sync: one snapshot row per user, protected by RLS.
create table if not exists public.oremus_snapshots (
  user_id uuid primary key references auth.users (id) on delete cascade,
  snapshot jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.oremus_snapshots enable row level security;

create policy "Users can read their own snapshot"
  on public.oremus_snapshots for select
  using (auth.uid() = user_id);

create policy "Users can insert their own snapshot"
  on public.oremus_snapshots for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own snapshot"
  on public.oremus_snapshots for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own snapshot"
  on public.oremus_snapshots for delete
  using (auth.uid() = user_id);
