-- LinkedOut: parody network for the people in the room.

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  headline text not null check (char_length(headline) between 1 and 80),
  emoji text not null default '💼',
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.skills (
  id smallint primary key,
  label text not null unique
);

create table public.endorsements (
  id bigint generated always as identity primary key,
  from_id uuid not null references public.profiles(id) on delete cascade,
  to_id uuid not null references public.profiles(id) on delete cascade,
  skill_id smallint not null references public.skills(id),
  created_at timestamptz not null default now(),
  unique (from_id, to_id, skill_id),
  check (from_id <> to_id)
);
create index endorsements_to_idx on public.endorsements(to_id);
create index endorsements_from_time_idx on public.endorsements(from_id, created_at);

alter table public.profiles enable row level security;
alter table public.skills enable row level security;
alter table public.endorsements enable row level security;

create policy "profiles read" on public.profiles for select to anon, authenticated using (true);
create policy "skills read" on public.skills for select to anon, authenticated using (true);
create policy "endorsements read" on public.endorsements for select to anon, authenticated using (true);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'endorsements'
  ) then
    alter publication supabase_realtime add table public.endorsements;
  end if;
end $$;

insert into public.skills (id, label) values
  (1, 'Turning it off and on again'),
  (2, 'Fluent in Meetings'),
  (3, 'Vibe Coding'),
  (4, 'Replying All'),
  (5, 'Synergy'),
  (6, 'Thought Leadership'),
  (7, 'Reading the Docs (Sometimes)'),
  (8, 'Blaming DNS'),
  (9, 'Mass-producing Slide Decks'),
  (10, 'Saying "Per My Last Email"'),
  (11, 'Disrupting Lunch'),
  (12, 'Deploying on Fridays'),
  (13, 'Naming Variables'),
  (14, 'Making Coffee Strategically'),
  (15, 'Reaching Out Proactively'),
  (16, 'Moving Fast and Breaking Prod'),
  (17, 'Agile Napping'),
  (18, 'Googling Efficiently'),
  (19, 'Pivoting'),
  (20, 'Circling Back'),
  (21, 'Offsite Planning'),
  (22, 'Prompt Whispering'),
  (23, 'Tab Hoarding'),
  (24, 'Working Hard at Hardly Working')
on conflict (id) do nothing;

create or replace function public.upsert_profile(p_name text, p_headline text, p_emoji text default '💼')
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := trim(coalesce(p_name, ''));
  v_headline text := trim(coalesce(p_headline, ''));
  v_emoji text := trim(coalesce(p_emoji, ''));
  v_id uuid;
begin
  if v_uid is null then raise exception 'auth required'; end if;
  if char_length(v_name) not between 1 and 24 then raise exception 'name must be 1-24 characters'; end if;
  if char_length(v_headline) not between 1 and 80 then raise exception 'headline must be 1-80 characters'; end if;
  if v_emoji = '' or char_length(v_emoji) > 8 then v_emoji := '💼'; end if;

  insert into profiles (user_id, name, headline, emoji)
  values (v_uid, v_name, v_headline, v_emoji)
  on conflict (user_id) do update
    set name = excluded.name, headline = excluded.headline, emoji = excluded.emoji
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.endorse(p_to uuid, p_skill smallint)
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
  if not exists (select 1 from profiles where id = p_to) then raise exception 'person not found'; end if;
  if not exists (select 1 from skills where id = p_skill) then raise exception 'skill not found'; end if;
  if v_me = p_to then raise exception 'cannot endorse yourself'; end if;
  if (select count(*) from endorsements where from_id = v_me and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'slow down';
  end if;

  insert into endorsements (from_id, to_id, skill_id) values (v_me, p_to, p_skill)
  on conflict do nothing;
  get diagnostics v_rows = row_count;
  return jsonb_build_object('ok', true, 'duplicate', v_rows = 0);
end $$;

create or replace function public.top_people(p_limit int default 10)
returns table(id uuid, name text, headline text, emoji text, endorsements bigint)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.name, p.headline, p.emoji, count(e.id) as endorsements
  from profiles p
  left join endorsements e on e.to_id = p.id
  group by p.id
  order by count(e.id) desc, p.created_at asc
  limit greatest(p_limit, 1)
$$;

create or replace function public.profile_skills(p_profile uuid)
returns table(skill_id smallint, label text, cnt bigint, endorsed_by_me boolean)
language sql
stable
security definer
set search_path = public
as $$
  select s.id, s.label, count(e.id) as cnt,
    coalesce(bool_or(e.from_id = (select id from profiles where user_id = auth.uid())), false) as endorsed_by_me
  from endorsements e
  join skills s on s.id = e.skill_id
  where e.to_id = p_profile
  group by s.id, s.label
  order by cnt desc, s.id
$$;

revoke all on function public.upsert_profile(text, text, text) from public, anon;
revoke all on function public.endorse(uuid, smallint) from public, anon;
revoke all on function public.top_people(int) from public;
revoke all on function public.profile_skills(uuid) from public;
grant execute on function public.upsert_profile(text, text, text) to authenticated;
grant execute on function public.endorse(uuid, smallint) to authenticated;
grant execute on function public.top_people(int) to anon, authenticated;
grant execute on function public.profile_skills(uuid) to anon, authenticated;

-- Seed: fictional demo people (invented, not real).
insert into public.profiles (id, name, headline, emoji, is_demo, created_at) values
  ('00000000-0000-4000-8000-000000000001', 'Brad Synergy', 'Visionary Thought Leader | Disrupting Lunch', '🦈', true, now() - interval '8 minutes'),
  ('00000000-0000-4000-8000-000000000002', 'Priya Pivot', 'Serial Pivoter | Ex-Future CEO', '🌀', true, now() - interval '7 minutes'),
  ('00000000-0000-4000-8000-000000000003', 'Chad Standup', 'Scrum Wizard | 15 Minutes Means 45', '🧙', true, now() - interval '6 minutes'),
  ('00000000-0000-4000-8000-000000000004', 'Karen Reply-All', 'Inbox Zero Never | Per My Last Email', '📧', true, now() - interval '5 minutes'),
  ('00000000-0000-4000-8000-000000000005', 'Devon Deploy', 'Full-Stack Friday Deployer | Prod Is My Staging', '🔥', true, now() - interval '4 minutes'),
  ('00000000-0000-4000-8000-000000000006', 'Olivia Offsite', 'Chief Vibes Officer | Trust-Fall Facilitator', '🏕️', true, now() - interval '3 minutes'),
  ('00000000-0000-4000-8000-000000000007', 'Greg Tabs', 'Tab Hoarder | 400 Open, 0 Read', '🗂️', true, now() - interval '2 minutes'),
  ('00000000-0000-4000-8000-000000000008', 'Mina Prompt', 'Prompt Whisperer | Talks To Robots For Money', '🤖', true, now() - interval '1 minute')
on conflict (id) do nothing;

insert into public.endorsements (from_id, to_id, skill_id, created_at)
select ('00000000-0000-4000-8000-00000000000' || f)::uuid, ('00000000-0000-4000-8000-00000000000' || t)::uuid, s, now() - (n || ' seconds')::interval
from (values
  (2,1,11,600),(3,1,6,570),(4,1,5,540),(5,1,11,510),(6,1,6,480),
  (1,2,19,450),(3,2,19,420),(8,2,3,390),(4,2,20,360),
  (1,3,2,330),(2,3,17,300),(6,3,2,270),
  (1,4,4,240),(7,4,10,210),(8,4,10,180),
  (2,5,12,150),(3,5,16,130),(7,5,8,110),
  (1,6,21,90),(4,6,14,75),
  (8,7,23,60),(5,7,18,45),
  (1,8,22,30),(2,8,3,20),(5,8,22,10)
) as v(f, t, s, n)
on conflict do nothing;
