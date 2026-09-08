-- Claude-ON progress tracking.
--
-- Run this once in the Supabase SQL editor (Dashboard → SQL Editor → New query)
-- for the project whose URL and anon key you put in VITE_SUPABASE_URL and
-- VITE_SUPABASE_ANON_KEY. Without it, sign-in works but the profile screen
-- reports that progress could not be loaded.
--
-- Auth settings this app expects (Dashboard → Authentication):
--   * Sign In / Providers → Email: enabled, "Confirm email" ON. The sign-up
--     screen asks for the 6-digit code, so the "Confirm signup" email template
--     must include {{ .Token }} (the default template sends only a link).
--   * URL Configuration → Site URL: the site's own origin. Add
--     <origin>/login to the redirect allow list, or the password-reset link
--     will bounce.
--
-- `module_id` is the page's `progressId` from the CMS, never its slug — that is
-- what lets a lesson be renamed or re-parented without erasing anyone's record
-- of having finished it.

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
