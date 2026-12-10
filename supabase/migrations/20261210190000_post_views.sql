-- Per-post analytics: impressions, unique viewers, author-only stats.

create table if not exists public.post_views (
  post_id bigint not null references public.posts(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  views int not null default 1,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (post_id, viewer_id)
);
alter table public.post_views enable row level security; -- no policies: access only via the functions below

create or replace function public.record_views(p_posts bigint[])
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
  if p_posts is null or coalesce(array_length(p_posts, 1), 0) = 0 then return; end if;
  if array_length(p_posts, 1) > 20 then raise exception 'too many posts'; end if;
  -- rolling rate limit: at most ~300 rows touched per minute (<= 15 full calls)
  if (select count(*) from post_views where viewer_id = v_me and last_seen > now() - interval '1 minute') >= 300 then
    raise exception 'slow down';
  end if;

  insert into post_views (post_id, viewer_id)
  select p.id, v_me from posts p
  where p.id = any (p_posts) and p.author_id <> v_me
  on conflict (post_id, viewer_id) do update
    set views = post_views.views + 1, last_seen = now()
    where post_views.last_seen < now() - interval '10 minutes';
end $$;

create or replace function public.posts_view_counts(p_ids bigint[])
returns table(post_id bigint, impressions bigint, unique_viewers bigint)
language sql
stable
security definer
set search_path = public
as $$
  select v.post_id, sum(v.views)::bigint, count(*)::bigint
  from post_views v
  where v.post_id = any (p_ids)
  group by v.post_id
$$;

create or replace function public.post_stats(p_post bigint)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_me uuid;
  v_author uuid;
  v_imp bigint; v_uniq bigint;
  v_c int; v_i int; v_l int; v_h int; v_cm int;
  v_top jsonb := '[]'::jsonb;
begin
  select id into v_me from profiles where user_id = auth.uid();
  select author_id into v_author from posts where id = p_post;
  if v_author is null then return null; end if;
  select coalesce(sum(views), 0), count(*) into v_imp, v_uniq from post_views where post_id = p_post;
  select count(*) filter (where kind = 'congrats'), count(*) filter (where kind = 'insightful'),
         count(*) filter (where kind = 'love'), count(*) filter (where kind = 'laugh')
    into v_c, v_i, v_l, v_h from reactions where post_id = p_post;
  select count(*) into v_cm from comments where post_id = p_post;
  if v_me is not null and v_me = v_author then
    select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'emoji', t.emoji, 'views', t.views)), '[]'::jsonb) into v_top
    from (select p.name, p.emoji, v.views from post_views v join profiles p on p.id = v.viewer_id
          where v.post_id = p_post order by v.views desc, v.last_seen desc limit 5) t;
  end if;
  return jsonb_build_object(
    'impressions', v_imp, 'unique_viewers', v_uniq,
    'reactions', jsonb_build_object('congrats', v_c, 'insightful', v_i, 'love', v_l, 'laugh', v_h),
    'comments', v_cm,
    'score', v_uniq * 2 + (v_c + v_i + v_l + v_h) * 5 + v_cm * 8,
    'top_viewers', v_top);
end $$;

revoke all on function public.record_views(bigint[]) from public, anon;
grant execute on function public.record_views(bigint[]) to authenticated;
revoke all on function public.posts_view_counts(bigint[]) from public;
grant execute on function public.posts_view_counts(bigint[]) to anon, authenticated;
revoke all on function public.post_stats(bigint) from public;
grant execute on function public.post_stats(bigint) to anon, authenticated;

-- seed (cosmetic): demo profiles that still exist view each other's demo posts
insert into public.post_views (post_id, viewer_id, views, first_seen, last_seen)
select p.id, v.id, 1 + (abs(hashtext(p.id::text || v.id::text)) % 4), now() - interval '30 minutes', now() - interval '20 minutes'
from public.posts p
join public.profiles a on a.id = p.author_id and a.is_demo
join public.profiles v on v.is_demo and v.id <> p.author_id
on conflict do nothing;
