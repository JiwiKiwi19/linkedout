alter table public.profiles add column if not exists location text not null default '' check (char_length(location) <= 40);
alter table public.profiles add column if not exists experience jsonb not null default '[]'::jsonb;

create or replace function public.update_profile(p_name text, p_headline text, p_location text, p_about text, p_experience jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_name text; v_headline text; v_loc text; v_about text;
  v_exp jsonb := '[]'::jsonb;
  e jsonb; k text;
  v_role text; v_company text; v_dates text; v_desc text;
  clean constant text := '[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]';
begin
  if v_uid is null then raise exception 'auth required'; end if;
  v_name := trim(regexp_replace(coalesce(p_name, ''), clean, '', 'g'));
  v_headline := trim(regexp_replace(coalesce(p_headline, ''), clean, '', 'g'));
  v_loc := trim(regexp_replace(coalesce(p_location, ''), clean, '', 'g'));
  v_about := trim(regexp_replace(coalesce(p_about, ''), clean, '', 'g'));
  if char_length(v_name) not between 1 and 24 then raise exception 'name must be 1-24 characters'; end if;
  if char_length(v_headline) not between 1 and 80 then raise exception 'headline must be 1-80 characters'; end if;
  if char_length(v_loc) > 40 then raise exception 'location must be at most 40 characters'; end if;
  if char_length(v_about) > 160 then raise exception 'about must be at most 160 characters'; end if;
  if p_experience is null or jsonb_typeof(p_experience) <> 'array' or jsonb_array_length(p_experience) > 3 then
    raise exception 'invalid experience';
  end if;
  for e in select * from jsonb_array_elements(p_experience) loop
    if jsonb_typeof(e) <> 'object' then raise exception 'invalid experience'; end if;
    foreach k in array array['role','company','dates','desc'] loop
      if e ? k and jsonb_typeof(e -> k) <> 'string' then raise exception 'invalid experience'; end if;
    end loop;
    v_role := trim(regexp_replace(coalesce(e ->> 'role', ''), clean, '', 'g'));
    v_company := trim(regexp_replace(coalesce(e ->> 'company', ''), clean, '', 'g'));
    v_dates := trim(regexp_replace(coalesce(e ->> 'dates', ''), clean, '', 'g'));
    v_desc := trim(regexp_replace(coalesce(e ->> 'desc', ''), clean, '', 'g'));
    if char_length(v_role) not between 1 and 60 or char_length(v_company) > 60
       or char_length(v_dates) > 40 or char_length(v_desc) > 120 then
      raise exception 'invalid experience';
    end if;
    v_exp := v_exp || jsonb_build_array(jsonb_build_object('role', v_role, 'company', v_company, 'dates', v_dates, 'desc', v_desc));
  end loop;
  update profiles
    set name = v_name, headline = v_headline, location = v_loc, about = v_about, experience = v_exp
    where user_id = v_uid;
  if not found then raise exception 'profile first'; end if;
end $$;

revoke all on function public.update_profile(text, text, text, text, jsonb) from public, anon;
grant execute on function public.update_profile(text, text, text, text, jsonb) to authenticated;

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
    'location', p.location, 'experience', p.experience,
    'created_at', p.created_at, 'is_demo', p.is_demo,
    'connection_count', (select count(*) from connections x where x.status = 'accepted' and (x.from_id = p.id or x.to_id = p.id)),
    'connection_state', v_state,
    'endorsements_received', (select count(*) from endorsements where to_id = p.id),
    'endorsements_given', (select count(*) from endorsements where from_id = p.id),
    'posts_count', (select count(*) from posts where author_id = p.id),
    'is_me', v_state = 'self'
  );
end $$;
