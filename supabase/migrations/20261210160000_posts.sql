-- LinkedOut: posts, reactions, auto announcements.

create table public.posts (
  id bigint generated always as identity primary key,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 280),
  kind text not null default 'post' check (kind in ('post','announce')),
  created_at timestamptz not null default now()
);
create index posts_time_idx on public.posts(created_at desc);
create index posts_author_time_idx on public.posts(author_id, created_at);

create table public.reactions (
  post_id bigint references public.posts(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete cascade,
  kind text check (kind in ('congrats','insightful','love','laugh')),
  created_at timestamptz default now(),
  primary key (post_id, profile_id, kind)
);
create index reactions_profile_time_idx on public.reactions(profile_id, created_at);

alter table public.posts enable row level security;
alter table public.reactions enable row level security;
create policy "posts read" on public.posts for select to anon, authenticated using (true);
create policy "reactions read" on public.reactions for select to anon, authenticated using (true);

do $$
declare t text;
begin
  foreach t in array array['posts','reactions'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

create or replace function public.create_post(p_body text)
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
  if char_length(v_body) not between 1 and 280 then raise exception 'post must be 1-280 characters'; end if;
  if (select count(*) from posts where author_id = v_me and created_at > now() - interval '1 minute') >= 5 then
    raise exception 'slow down';
  end if;
  insert into posts (author_id, body, kind) values (v_me, v_body, 'post') returning id into v_id;
  return v_id;
end $$;

create or replace function public.react(p_post bigint, p_kind text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_me uuid;
  v_rows int;
begin
  if v_uid is null then raise exception 'auth required'; end if;
  select id into v_me from profiles where user_id = v_uid;
  if v_me is null then raise exception 'create a profile first'; end if;
  if p_kind is null or p_kind not in ('congrats','insightful','love','laugh') then raise exception 'invalid reaction'; end if;
  if not exists (select 1 from posts where id = p_post) then raise exception 'post not found'; end if;
  if (select count(*) from reactions where profile_id = v_me and created_at > now() - interval '1 minute') >= 60 then
    raise exception 'slow down';
  end if;
  delete from reactions where post_id = p_post and profile_id = v_me and kind = p_kind;
  get diagnostics v_rows = row_count;
  if v_rows > 0 then
    return jsonb_build_object('reacted', false);
  end if;
  insert into reactions (post_id, profile_id, kind) values (p_post, v_me, p_kind) on conflict do nothing;
  return jsonb_build_object('reacted', true);
end $$;

create or replace function public.post_feed(p_limit int default 30)
returns table(id bigint, author_id uuid, author_name text, author_headline text, author_emoji text, body text, kind text, created_at timestamptz, congrats bigint, insightful bigint, love bigint, laugh bigint, my_reactions text[])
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
    coalesce(array_agg(r.kind) filter (where r.profile_id in (select m.id from me m)), '{}'::text[])
  from posts p
  join profiles a on a.id = p.author_id
  left join reactions r on r.post_id = p.id
  group by p.id, a.id
  order by p.created_at desc, p.id desc
  limit greatest(least(p_limit, 100), 1)
$$;

create or replace function public.announce_new_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  t text[] := array[
    'is thrilled to announce they have joined LinkedOut 🎉',
    'is humbled and honored to be in this room.',
    'just joined the network. Let''s synergize.',
    'has entered the chat. Please hold your applause.',
    'is excited to share a new chapter: showing up.',
    'joined LinkedOut. Open to work, snacks, and compliments.',
    'is here to disrupt the room. Gently.',
    'has pivoted into this network. Thoughts?'
  ];
begin
  if NEW.is_demo = false then
    insert into posts (author_id, body, kind)
    values (NEW.id, t[1 + floor(random() * array_length(t, 1))::int], 'announce');
  end if;
  return NEW;
end $$;

create trigger profiles_announce after insert on public.profiles
  for each row when (NEW.is_demo = false) execute function public.announce_new_profile();

revoke all on function public.create_post(text) from public, anon;
revoke all on function public.react(bigint, text) from public, anon;
revoke all on function public.post_feed(int) from public;
revoke all on function public.announce_new_profile() from public, anon, authenticated;
grant execute on function public.create_post(text) to authenticated;
grant execute on function public.react(bigint, text) to authenticated;
grant execute on function public.post_feed(int) to anon, authenticated;

-- Seed demo posts (fictional people).
insert into public.posts (author_id, body, created_at)
select v.a::uuid, v.b, now() - (v.n || ' seconds')::interval
from (values
  ('00000000-0000-4000-8000-000000000001', 'Humbled to announce that I attended a meeting that could have been an email.', 500),
  ('00000000-0000-4000-8000-000000000002', 'Agree? 👇 (no)', 420),
  ('00000000-0000-4000-8000-000000000003', 'Fired my alarm clock. It lacked alignment.', 340),
  ('00000000-0000-4000-8000-000000000005', 'Deployed to prod on a Friday. Leadership is doing it while scared.', 260),
  ('00000000-0000-4000-8000-000000000007', 'I have 400 tabs open and each one is a learning opportunity.', 180),
  ('00000000-0000-4000-8000-000000000008', 'Told the AI "make it pop". It did. Now we are both in therapy.', 100)
) as v(a, b, n)
where not exists (select 1 from public.posts p where p.author_id = v.a::uuid and p.body = v.b);

insert into public.reactions (post_id, profile_id, kind)
select p.id, v.r::uuid, v.k
from (values
  ('Humbled to announce that I attended a meeting that could have been an email.', '00000000-0000-4000-8000-000000000002', 'laugh'),
  ('Humbled to announce that I attended a meeting that could have been an email.', '00000000-0000-4000-8000-000000000004', 'insightful'),
  ('Humbled to announce that I attended a meeting that could have been an email.', '00000000-0000-4000-8000-000000000006', 'congrats'),
  ('Agree? 👇 (no)', '00000000-0000-4000-8000-000000000001', 'laugh'),
  ('Agree? 👇 (no)', '00000000-0000-4000-8000-000000000003', 'laugh'),
  ('Fired my alarm clock. It lacked alignment.', '00000000-0000-4000-8000-000000000004', 'insightful'),
  ('Fired my alarm clock. It lacked alignment.', '00000000-0000-4000-8000-000000000007', 'love'),
  ('Fired my alarm clock. It lacked alignment.', '00000000-0000-4000-8000-000000000008', 'laugh'),
  ('Deployed to prod on a Friday. Leadership is doing it while scared.', '00000000-0000-4000-8000-000000000001', 'congrats'),
  ('Deployed to prod on a Friday. Leadership is doing it while scared.', '00000000-0000-4000-8000-000000000002', 'insightful'),
  ('Deployed to prod on a Friday. Leadership is doing it while scared.', '00000000-0000-4000-8000-000000000006', 'laugh'),
  ('I have 400 tabs open and each one is a learning opportunity.', '00000000-0000-4000-8000-000000000003', 'love'),
  ('I have 400 tabs open and each one is a learning opportunity.', '00000000-0000-4000-8000-000000000008', 'insightful'),
  ('Told the AI "make it pop". It did. Now we are both in therapy.', '00000000-0000-4000-8000-000000000005', 'laugh'),
  ('Told the AI "make it pop". It did. Now we are both in therapy.', '00000000-0000-4000-8000-000000000001', 'love'),
  ('Told the AI "make it pop". It did. Now we are both in therapy.', '00000000-0000-4000-8000-000000000004', 'congrats')
) as v(b, r, k)
join public.posts p on p.body = v.b and p.author_id in (select id from public.profiles where is_demo)
on conflict do nothing;
