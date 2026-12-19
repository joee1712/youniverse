-- Run once in the SQL Editor in your own Supabase project. Safe to repeat.
begin;
create table if not exists public.yh_data (
  id text primary key,
  rev integer not null default 0,
  doc jsonb not null default '{}'::jsonb
);
create table if not exists public.yh_sessions (
  digest text primary key,
  account uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null
);
alter table public.yh_data enable row level security;
alter table public.yh_sessions enable row level security;
revoke all on table public.yh_data, public.yh_sessions from public, anon, authenticated;
grant select,insert,update,delete on table public.yh_data, public.yh_sessions to service_role;
insert into public.yh_data(id) values ('world'),('activity') on conflict(id) do nothing;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('yh-private','yh-private',false,41943040,
array['image/png','image/jpeg','image/webp','image/gif','audio/mpeg','audio/mp4','audio/wav','audio/ogg','video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public = false, file_size_limit=excluded.file_size_limit, allowed_mime_types=excluded.allowed_mime_types;
commit;
