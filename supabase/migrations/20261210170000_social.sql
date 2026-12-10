-- LinkedOut: profiles pages, comments, connections, notifications.

alter table public.profiles
  add column if not exists about text not null default '' check (char_length(about) <= 160),
  add column if not exists notif_seen_at timestamptz not null default now();

create table if not exists public.comments (
  id bigint generated always as identity primary key,
  post_id bigint not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 200),
  created_at timestamptz default now()
);
create index if not exists comments_post_idx on public.comments(post_id, created_at);
create index if not exists comments_author_time_idx on public.comments(author_id, created_at);

create table if not exists public.connections (
  id bigint generated always as identity primary key,
  from_id uuid not null references public.profiles(id) on delete cascade,
  to_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz default now(),
  accepted_at timestamptz,
  check (from_id <> to_id)
);
create unique index if not exists connections_pair_uidx on public.connections (least(from_id, to_id), greatest(from_id, to_id));
create index if not exists connections_to_idx on public.connections(to_id);
create index if not exists connections_from_time_idx on public.connections(from_id, created_at);

alter table public.comments enable row level security;
alter table public.connections enable row level security;
drop policy if exists "comments read" on public.comments;
drop policy if exists "connections read" on public.connections;
create policy "comments read" on public.comments for select to anon, authenticated using (true);
create policy "connections read" on public.connections for select to anon, authenticated using (true);

do $$
declare t text;
begin
  foreach t in array array['comments','connections'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

create or replace function public.update_about(p_about text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_about text := trim(coalesce(p_about, ''));
begin
  if v_uid is null then raise exception 'auth required'; end if;
  if char_length(v_about) > 160 then raise exception 'about must be at most 160 characters'; end if;
  update profiles set about = v_about where user_id = v_uid;
  if not found then raise exception 'create a profile first'; end if;
end $$;

create or replace function public.create_comment(p_post bigint, p_body text)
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
  if char_length(v_body) not between 1 and 200 then raise exception 'comment must be 1-200 characters'; end if;
  if not exists (select 1 from posts where id = p_post) then raise exception 'post not found'; end if;
  if (select count(*) from comments where author_id = v_me and created_at > now() - interval '1 minute') >= 10 then
    raise exception 'slow down';
  end if;
  insert into comments (post_id, author_id, body) values (p_post, v_me, v_body) returning id into v_id;
  return v_id;
end $$;

create or replace function public.post_comments(p_post bigint)
returns table(id bigint, author_id uuid, author_name text, author_emoji text, body text, created_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select c.id, c.author_id, a.name, a.emoji, c.body, c.created_at
  from comments c join profiles a on a.id = c.author_id
  where c.post_id = p_post
  order by c.created_at asc, c.id asc
$$;

create or replace function public.connect(p_to uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_me uuid;
  v_row connections%rowtype;
begin
  if v_uid is null then raise exception 'auth required'; end if;
  select id into v_me from profiles where user_id = v_uid;
  if v_me is null then raise exception 'create a profile first'; end if;
  if v_me = p_to then raise exception 'cannot connect with yourself'; end if;
  if not exists (select 1 from profiles where id = p_to) then raise exception 'person not found'; end if;

  select * into v_row from connections
  where (from_id = v_me and to_id = p_to) or (from_id = p_to and to_id = v_me);
  if found then
    if v_row.status = 'accepted' then return 'connected'; end if;
    if v_row.from_id = v_me then return 'pending'; end if;
    update connections set status = 'accepted', accepted_at = now() where id = v_row.id;
    return 'connected';
  end if;

  if (select count(*) from connections where from_id = v_me and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'slow down';
  end if;
  insert into connections (from_id, to_id) values (v_me, p_to) on conflict do nothing;
  return 'pending';
end $$;

create or replace function public.accept_connection(p_from uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_me uuid;
begin
  if v_uid is null then raise exception 'auth required'; end if;
  select id into v_me from profiles where user_id = v_uid;
  if v_me is null then raise exception 'create a profile first'; end if;
  update connections set status = 'accepted', accepted_at = now()
  where from_id = p_from and to_id = v_me and status = 'pending';
  if not found then raise exception 'request not found'; end if;
end $$;

create or replace function public.profile_overview(p_profile uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_me uuid;
  p profiles%rowtype;
  v_state text := 'none';
  c connections%rowtype;
begin
  select * into p from profiles where id = p_profile;
  if not found then return null; end if;
  select id into v_me from profiles where user_id = auth.uid();
  if v_me is not null then
    if v_me = p.id then v_state := 'self';
    else
      select * into c from connections
      where (from_id = v_me and to_id = p.id) or (from_id = p.id and to_id = v_me);
      if found then
        v_state := case when c.status = 'accepted' then 'connected'
                        when c.from_id = v_me then 'pending_out' else 'pending_in' end;
      end if;
    end if;
  end if;
  return jsonb_build_object(
    'id', p.id, 'name', p.name, 'headline', p.headline, 'emoji', p.emoji, 'about', p.about,
    'created_at', p.created_at, 'is_demo', p.is_demo,
    'connection_count', (select count(*) from connections x where x.status = 'accepted' and (x.from_id = p.id or x.to_id = p.id)),
    'connection_state', v_state,
    'endorsements_received', (select count(*) from endorsements where to_id = p.id),
    'endorsements_given', (select count(*) from endorsements where from_id = p.id),
    'posts_count', (select count(*) from posts where author_id = p.id),
    'is_me', v_state = 'self'
  );
end $$;

drop function if exists public.post_feed(int);
create function public.post_feed(p_limit int default 30)
returns table(id bigint, author_id uuid, author_name text, author_headline text, author_emoji text, body text, kind text, created_at timestamptz, congrats bigint, insightful bigint, love bigint, laugh bigint, my_reactions text[], comment_count bigint)
language sql
stable
security definer
set search_path = public
as $$
  with me as (select pr.id from profiles pr where pr.user_id = auth.uid())
  select p.id, p.author_id, a.name, a.headline, a.emoji, p.body, p.kind, p.created_at,
    count(r.*) filter (where r.kind = 'congrats'),
    count(r.*) filter (where r.kind = 'insightful'),
    count(r.*) filter (where r.kind = 'love'),
    count(r.*) filter (where r.kind = 'laugh'),
    coalesce(array_agg(r.kind) filter (where r.profile_id in (select m.id from me m)), '{}'::text[]),
    (select count(*) from comments c where c.post_id = p.id)
  from posts p
  join profiles a on a.id = p.author_id
  left join reactions r on r.post_id = p.id
  group by p.id, a.id
  order by p.created_at desc, p.id desc
  limit greatest(least(p_limit, 100), 1)
$$;

create or replace function public.profile_posts(p_profile uuid, p_limit int default 20)
returns table(id bigint, author_id uuid, author_name text, author_headline text, author_emoji text, body text, kind text, created_at timestamptz, congrats bigint, insightful bigint, love bigint, laugh bigint, my_reactions text[], comment_count bigint)
language sql
stable
security definer
set search_path = public
as $$
  with me as (select pr.id from profiles pr where pr.user_id = auth.uid())
  select p.id, p.author_id, a.name, a.headline, a.emoji, p.body, p.kind, p.created_at,
    count(r.*) filter (where r.kind = 'congrats'),
    count(r.*) filter (where r.kind = 'insightful'),
    count(r.*) filter (where r.kind = 'love'),
    count(r.*) filter (where r.kind = 'laugh'),
    coalesce(array_agg(r.kind) filter (where r.profile_id in (select m.id from me m)), '{}'::text[]),
    (select count(*) from comments c where c.post_id = p.id)
  from posts p
  join profiles a on a.id = p.author_id
  left join reactions r on r.post_id = p.id
  where p.author_id = p_profile
  group by p.id, a.id
  order by p.created_at desc, p.id desc
  limit greatest(least(p_limit, 100), 1)
$$;

create or replace function public.my_notifications(p_limit int default 30)
returns table(kind text, actor_id uuid, actor_name text, actor_emoji text, detail text, post_id bigint, created_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  with me as (select id from profiles where user_id = auth.uid()),
  n as (
    select 'endorse'::text as kind, e.from_id as actor, s.label as detail, null::bigint as post_id, e.created_at
      from endorsements e join skills s on s.id = e.skill_id, me where e.to_id = me.id
    union all
    select 'react', r.profile_id, r.kind, r.post_id, r.created_at
      from reactions r join posts p on p.id = r.post_id, me where p.author_id = me.id and r.profile_id <> me.id
    union all
    select 'comment', c.author_id, left(c.body, 60), c.post_id, c.created_at
      from comments c join posts p on p.id = c.post_id, me where p.author_id = me.id and c.author_id <> me.id
    union all
    select 'connect_request', x.from_id, null, null, x.created_at
      from connections x, me where x.to_id = me.id and x.status = 'pending'
    union all
    select 'connected', x.to_id, null, null, coalesce(x.accepted_at, x.created_at)
      from connections x, me where x.from_id = me.id and x.status = 'accepted'
  )
  select n.kind, n.actor, a.name, a.emoji, n.detail, n.post_id, n.created_at
  from n join profiles a on a.id = n.actor
  order by n.created_at desc
  limit greatest(least(p_limit, 200), 1)
$$;

create or replace function public.unread_count()
returns int
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::int from public.my_notifications(200) n
  where n.created_at > (select notif_seen_at from profiles where user_id = auth.uid())
$$;

create or replace function public.mark_notifications_seen()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  update profiles set notif_seen_at = now() where user_id = auth.uid();
end $$;

revoke all on function public.update_about(text) from public, anon;
revoke all on function public.create_comment(bigint, text) from public, anon;
revoke all on function public.connect(uuid) from public, anon;
revoke all on function public.accept_connection(uuid) from public, anon;
revoke all on function public.mark_notifications_seen() from public, anon;
revoke all on function public.post_comments(bigint) from public;
revoke all on function public.profile_overview(uuid) from public;
revoke all on function public.post_feed(int) from public;
revoke all on function public.profile_posts(uuid, int) from public;
revoke all on function public.my_notifications(int) from public;
revoke all on function public.unread_count() from public;
grant execute on function public.update_about(text) to authenticated;
grant execute on function public.create_comment(bigint, text) to authenticated;
grant execute on function public.connect(uuid) to authenticated;
grant execute on function public.accept_connection(uuid) to authenticated;
grant execute on function public.mark_notifications_seen() to authenticated;
grant execute on function public.post_comments(bigint) to anon, authenticated;
grant execute on function public.profile_overview(uuid) to anon, authenticated;
grant execute on function public.post_feed(int) to anon, authenticated;
grant execute on function public.profile_posts(uuid, int) to anon, authenticated;
grant execute on function public.my_notifications(int) to anon, authenticated;
grant execute on function public.unread_count() to anon, authenticated;

-- Seed: demo comments (fictional people) and connections.
insert into public.comments (post_id, author_id, body, created_at)
select p.id, v.a::uuid, v.c, now() - (v.n || ' seconds')::interval
from (values
  ('Humbled to announce that I attended a meeting that could have been an email.', '00000000-0000-4000-8000-000000000004', 'Per my last email, this was an email.', 90),
  ('Humbled to announce that I attended a meeting that could have been an email.', '00000000-0000-4000-8000-000000000003', 'Let''s take this offline. And online. And offline.', 80),
  ('Deployed to prod on a Friday. Leadership is doing it while scared.', '00000000-0000-4000-8000-000000000006', 'Brave. Reckless. Inspiring. Mostly reckless.', 70),
  ('Fired my alarm clock. It lacked alignment.', '00000000-0000-4000-8000-000000000002', 'Pivoting to naps. Thoughts?', 60),
  ('I have 400 tabs open and each one is a learning opportunity.', '00000000-0000-4000-8000-000000000008', 'Have you tried asking the tabs how they feel?', 50)
) as v(b, a, c, n)
join public.posts p on p.body = v.b and p.author_id in (select id from public.profiles where is_demo)
where not exists (select 1 from public.comments x where x.post_id = p.id and x.author_id = v.a::uuid and x.body = v.c);

insert into public.connections (from_id, to_id, status, created_at, accepted_at)
select ('00000000-0000-4000-8000-00000000000' || f)::uuid, ('00000000-0000-4000-8000-00000000000' || t)::uuid, 'accepted', now() - interval '5 minutes', now() - interval '4 minutes'
from (values (1,2),(1,3),(2,8),(5,7)) as v(f, t)
on conflict do nothing;
