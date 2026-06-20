create table if not exists public.module_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  module_id text not null,
  state text not null check (state in ('Not started', 'In progress', 'Done')),
  updated_at timestamptz not null default now(),
  primary key (user_id, module_id)
);

alter table public.module_progress enable row level security;

create policy "Users can read their own progress"
on public.module_progress
for select
to authenticated
using (auth.uid() = user_id);

create policy "Users can insert their own progress"
on public.module_progress
for insert
to authenticated
with check (auth.uid() = user_id);

create policy "Users can update their own progress"
on public.module_progress
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);
