-- デザイン変更: 豆皿と文様をやめ、「歩く具材」と色に置きかえる

create function private.is_mate(k text) returns boolean language sql immutable set search_path = '' as $$
  select k in ('ninjin','tomato','tamanegi','jagaimo','nasu','broccoli','shiitake','tamago','onigiri',
    'pan','sakana','ebi','ichigo','pudding','lemon','corn','niku','negi');
$$;
create function private.are_mates(ks text[]) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(array_length(ks, 1), 0) between 1 and 3
    and array_position(ks, null) is null
    and (select bool_and(private.is_mate(k)) from unnest(ks) as k);
$$;
create function private.random_mate() returns text language sql volatile set search_path = '' as $$
  select (array['ninjin','tomato','tamanegi','jagaimo','nasu','broccoli','shiitake','tamago','onigiri',
    'pan','sakana','ebi','ichigo','pudding','lemon','corn','niku','negi'])[1 + floor(random() * 18)::int];
$$;
create function private.random_color() returns text language sql volatile set search_path = '' as $$
  select (array['momo','tamago','melon','soda','budou','anzu'])[1 + floor(random() * 6)::int];
$$;
revoke all on function private.is_mate(text), private.are_mates(text[]), private.random_mate(),
  private.random_color() from public;
grant execute on function private.is_mate(text), private.are_mates(text[]), private.random_mate(),
  private.random_color() to authenticated;

-- メンバー: 自分の具材
alter table public.profiles add column mate text not null default private.random_mate()
  check (private.is_mate(mate));
grant update (mate) on public.profiles to authenticated;

-- レシピ: 顔になる具材(1〜3)と色
alter table public.recipes
  add column mates text[] not null default array[private.random_mate()] check (private.are_mates(mates)),
  add column color text not null default private.random_color()
    check (color in ('momo','tamago','melon','soda','budou','anzu'));

-- グループ: 目印の具材と色
alter table public.groups
  add column mate text not null default private.random_mate() check (private.is_mate(mate)),
  add column color text not null default private.random_color()
    check (color in ('momo','tamago','melon','soda','budou','anzu'));
grant update (mate, color) on public.groups to authenticated;

drop function public.get_invite(text);
create function public.get_invite(p_token text)
returns table (group_id uuid, group_name text, mate text, color text)
language sql stable security definer set search_path = '' as $$
  select g.id, g.name, g.mate, g.color from public.group_invites i
  join public.groups g on g.id = i.group_id
  where i.token = p_token and i.expires_at > now();
$$;
revoke all on function public.get_invite(text) from public, anon;
grant execute on function public.get_invite(text) to authenticated;

drop function public.get_shared_recipe(text);
create function public.get_shared_recipe(p_token text)
returns table (title text, description text, servings int, cook_minutes int, ingredients jsonb, steps jsonb,
  source_url text, image_path text, mates text[], color text, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.title, r.description, r.servings, r.cook_minutes, r.ingredients, r.steps,
    r.source_url, r.image_path, r.mates, r.color, r.updated_at
  from public.recipe_share_links l join public.recipes r on r.id = l.recipe_id
  where l.token = p_token;
$$;
revoke all on function public.get_shared_recipe(text) from public;
grant execute on function public.get_shared_recipe(text) to anon, authenticated;

alter table public.recipes drop column plate;
alter table public.groups drop column pattern;
drop function private.random_plate();
drop function private.random_pattern();
