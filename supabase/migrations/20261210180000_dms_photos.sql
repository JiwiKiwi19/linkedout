-- LinkedOut batch 2: direct messages, profile photos, open to work.

alter table public.profiles
  add column if not exists avatar_url text,
  add column if not exists open_to_work boolean not null default false;

-- ---------- direct messages ----------
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  from_id uuid not null references public.profiles(id) on delete cascade,
  to_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz default now(),
  check (from_id <> to_id)
);
create index if not exists messages_to_time_idx on public.messages(to_id, created_at);
create index if not exists messages_from_time_idx on public.messages(from_id, created_at);

create table if not exists public.dm_reads (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  other_id uuid not null references public.profiles(id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (profile_id, other_id)
);

alter table public.messages enable row level security;
alter table public.dm_reads enable row level security;
drop policy if exists "messages participants read" on public.messages;
create policy "messages participants read" on public.messages for select to authenticated
  using (exists (select 1 from public.profiles p where p.user_id = auth.uid() and p.id in (from_id, to_id)));
drop policy if exists "dm_reads own read" on public.dm_reads;
create policy "dm_reads own read" on public.dm_reads for select to authenticated
  using (exists (select 1 from public.profiles p where p.user_id = auth.uid() and p.id = profile_id));

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

create or replace function public.send_message(p_to uuid, p_body text)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_me uuid;
  v_body text := trim(coalesce(p_body, ''));
  v_id bigint;
begin
  if v_uid is null then raise exception 'auth required'; end if;
  select id into v_me from profiles where user_id = v_uid;
  if v_me is null then raise exception 'create a profile first'; end if;
  if char_length(v_body) not between 1 and 500 then raise exception 'message must be 1-500 characters'; end if;
  if not exists (
    select 1 from connections c where c.status = 'accepted'
      and ((c.from_id = v_me and c.to_id = p_to) or (c.from_id = p_to and c.to_id = v_me))
  ) then raise exception 'connect first'; end if;
  if (select count(*) from messages where from_id = v_me and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'slow down';
  end if;
  insert into messages (from_id, to_id, body) values (v_me, p_to, v_body) returning id into v_id;
  return v_id;
end $$;

create or replace function public.conversations()
returns table(other_id uuid, other_name text, other_emoji text, last_body text, last_at timestamptz, unread bigint)
language sql
stable
security definer
set search_path = public
as $$
  with me as (select id from profiles where user_id = auth.uid()),
  m as (
    select case when x.from_id = me.id then x.to_id else x.from_id end as other, x.*
    from messages x, me where x.from_id = me.id or x.to_id = me.id
  ),
  last as (select distinct on (other) other, body, created_at from m order by other, created_at desc, id desc)
  select l.other, a.name, a.emoji, l.body, l.created_at,
    (select count(*) from m where m.other = l.other and m.to_id = (select id from me)
       and m.created_at > coalesce((select r.seen_at from dm_reads r where r.profile_id = (select id from me) and r.other_id = l.other), '-infinity'::timestamptz))
  from last l join profiles a on a.id = l.other
  order by l.created_at desc
$$;

create or replace function public.thread(p_other uuid, p_limit int default 50)
returns table(id bigint, from_id uuid, body text, created_at timestamptz, is_mine boolean)
language sql
stable
security definer
set search_path = public
as $$
  with me as (select id from profiles where user_id = auth.uid())
  select t.id, t.from_id, t.body, t.created_at, t.from_id = (select id from me)
  from (
    select x.* from messages x, me
    where (x.from_id = me.id and x.to_id = p_other) or (x.from_id = p_other and x.to_id = me.id)
    order by x.created_at desc, x.id desc
    limit greatest(least(p_limit, 200), 1)
  ) t
  order by t.created_at asc, t.id asc
$$;

create or replace function public.mark_thread_seen(p_other uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_me uuid;
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  select id into v_me from profiles where user_id = auth.uid();
  if v_me is null then raise exception 'create a profile first'; end if;
  insert into dm_reads (profile_id, other_id, seen_at) values (v_me, p_other, now())
  on conflict (profile_id, other_id) do update set seen_at = now();
end $$;

create or replace function public.dm_unread()
returns int
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(unread), 0)::int from public.conversations()
$$;

-- ---------- avatars ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 1048576,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "avatars public read" on storage.objects;
drop policy if exists "avatars own insert" on storage.objects;
drop policy if exists "avatars own update" on storage.objects;
drop policy if exists "avatars own delete" on storage.objects;
create policy "avatars public read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'avatars');
create policy "avatars own insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select id::text from public.profiles where user_id = auth.uid()));
create policy "avatars own update" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select id::text from public.profiles where user_id = auth.uid()))
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select id::text from public.profiles where user_id = auth.uid()));
create policy "avatars own delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select id::text from public.profiles where user_id = auth.uid()));

-- Stores the object path (client builds the public URL with getPublicUrl).
create or replace function public.set_avatar(p_path text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_me uuid;
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  select id into v_me from profiles where user_id = auth.uid();
  if v_me is null then raise exception 'create a profile first'; end if;
  if p_path is null or left(p_path, 37) <> v_me::text || '/' or char_length(p_path) > 200 then
    raise exception 'invalid avatar path';
  end if;
  update profiles set avatar_url = p_path where id = v_me;
end $$;

create or replace function public.set_open_to_work(p_on boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  update profiles set open_to_work = coalesce(p_on, false) where user_id = auth.uid();
  if not found then raise exception 'create a profile first'; end if;
end $$;

revoke all on function public.send_message(uuid, text) from public, anon;
revoke all on function public.conversations() from public, anon;
revoke all on function public.thread(uuid, int) from public, anon;
revoke all on function public.mark_thread_seen(uuid) from public, anon;
revoke all on function public.dm_unread() from public, anon;
revoke all on function public.set_avatar(text) from public, anon;
revoke all on function public.set_open_to_work(boolean) from public, anon;
grant execute on function public.send_message(uuid, text) to authenticated;
grant execute on function public.conversations() to authenticated;
grant execute on function public.thread(uuid, int) to authenticated;
grant execute on function public.mark_thread_seen(uuid) to authenticated;
grant execute on function public.dm_unread() to authenticated;
grant execute on function public.set_avatar(text) to authenticated;
grant execute on function public.set_open_to_work(boolean) to authenticated;

-- ---------- seed (cosmetic) ----------
update public.profiles set open_to_work = true
where is_demo and id in ('00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000007');

insert into public.messages (from_id, to_id, body, created_at)
select v.f::uuid, v.t::uuid, v.b, now() - (v.n || ' seconds')::interval
from (values
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'Quick sync? It will take 5 minutes (60).', 200),
  ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'Let me pivot my calendar and circle back.', 150),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'Great. Synergy is a journey.', 100)
) as v(f, t, b, n)
where not exists (select 1 from public.messages m where m.from_id = v.f::uuid and m.to_id = v.t::uuid and m.body = v.b);
