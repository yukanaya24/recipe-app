-- 器と文様、縮小写真、URL取り込みの回数制限

create function private.random_plate() returns text language sql volatile set search_path = '' as $$
  select (array['seigaiha','asanoha','shippo','ichimatsu','yagasuri','yoroke','mameshibori','uroko'])[1 + floor(random() * 8)::int]
    || '-' || (array['full','rim','dip'])[1 + floor(random() * 3)::int];
$$;
create function private.random_pattern() returns text language sql volatile set search_path = '' as $$
  select (array['seigaiha','asanoha','shippo','ichimatsu','yagasuri','yoroke','mameshibori','uroko'])[1 + floor(random() * 8)::int];
$$;
revoke all on function private.random_plate(), private.random_pattern() from public;
grant execute on function private.random_plate() to authenticated;

-- 写真がないレシピに出す豆皿
alter table public.recipes add column plate text not null default private.random_plate()
  check (plate ~ '^(seigaiha|asanoha|shippo|ichimatsu|yagasuri|yoroke|mameshibori|uroko)-(full|rim|dip)$');
-- グループの目印になる文様
alter table public.groups add column pattern text not null default private.random_pattern()
  check (pattern ~ '^(seigaiha|asanoha|shippo|ichimatsu|yagasuri|yoroke|mameshibori|uroko)$');
grant update (pattern) on public.groups to authenticated;

-- 一覧用の縮小写真 (xxx-s.jpg) も、元の写真 (xxx.jpg) と同じ相手に見せる
create or replace function private.can_view_image(path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.recipes r
    where r.image_path in (path, regexp_replace(path, '-s\.jpg$', '.jpg'))
      and (r.owner_id = (select auth.uid()) or private.in_my_groups(r.id)));
$$;
create index recipes_image_idx on public.recipes (image_path) where image_path is not null;

drop function public.get_invite(text);
create function public.get_invite(p_token text)
returns table (group_id uuid, group_name text, pattern text)
language sql stable security definer set search_path = '' as $$
  select g.id, g.name, g.pattern from public.group_invites i
  join public.groups g on g.id = i.group_id
  where i.token = p_token and i.expires_at > now();
$$;
revoke all on function public.get_invite(text) from public, anon;
grant execute on function public.get_invite(text) to authenticated;

drop function public.get_shared_recipe(text);
create function public.get_shared_recipe(p_token text)
returns table (title text, description text, servings int, cook_minutes int, ingredients jsonb,
  steps jsonb, source_url text, image_path text, plate text, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.title, r.description, r.servings, r.cook_minutes, r.ingredients,
    r.steps, r.source_url, r.image_path, r.plate, r.updated_at
  from public.recipe_share_links l join public.recipes r on r.id = l.recipe_id
  where l.token = p_token;
$$;
revoke all on function public.get_shared_recipe(text) from public;
grant execute on function public.get_shared_recipe(text) to anon, authenticated;

-- URL取り込みは1人1時間30回まで
create table private.import_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  hour timestamptz not null,
  count int not null default 1,
  primary key (user_id, hour)
);
alter table private.import_usage enable row level security;
create function public.use_import_quota() returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if auth.uid() is null then return false; end if;
  delete from private.import_usage where user_id = auth.uid() and hour < now() - interval '1 day';
  insert into private.import_usage as u (user_id, hour) values (auth.uid(), date_trunc('hour', now()))
    on conflict (user_id, hour) do update set count = u.count + 1 returning u.count into n;
  return n <= 30;
end $$;
revoke all on function public.use_import_quota() from public, anon;
grant execute on function public.use_import_quota() to authenticated;
