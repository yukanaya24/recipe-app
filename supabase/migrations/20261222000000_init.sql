-- レシピアプリ 初期スキーマ
-- 見える範囲は3段階: 自分だけ(初期値) / 選んだグループ / リンクを知っている人
-- 権限はすべてこのファイル(RLS)で守る。画面側の出し分けには頼らない。

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ============ テーブル ============
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  created_at timestamptz not null default now()
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 50),
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_user_idx on public.group_members (user_id);

create table public.group_invites (
  token text primary key
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  group_id uuid not null references public.groups (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now()
);
create index group_invites_group_idx on public.group_invites (group_id);

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  description text not null default '' check (char_length(description) <= 2000),
  servings int check (servings between 1 and 100),
  cook_minutes int check (cook_minutes between 1 and 10000),
  -- [{"name": "玉ねぎ", "amount": "1個"}]
  ingredients jsonb not null default '[]' check (jsonb_typeof(ingredients) = 'array'),
  -- ["玉ねぎを切る", "炒める"]
  steps jsonb not null default '[]' check (jsonb_typeof(steps) = 'array'),
  source_url text check (source_url ~* '^https?://'),
  image_path text,
  search_text text generated always as (
    title || ' ' || jsonb_path_query_array(ingredients, '$[*].name')::text
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- 他人の写真のパスを自分のレシピに入れて公開する抜け道をふさぐ
  constraint image_path_is_own check (
    image_path is null
    or starts_with(image_path, owner_id::text || '/' || id::text || '/')
  )
);
create index recipes_owner_idx on public.recipes (owner_id, created_at desc);

create table public.recipe_groups (
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  shared_at timestamptz not null default now(),
  primary key (recipe_id, group_id)
);
create index recipe_groups_group_idx on public.recipe_groups (group_id, shared_at desc);

-- 行があれば「リンクを知っている人は誰でも閲覧可」。消せばリンクは無効になる。
create table public.recipe_share_links (
  recipe_id uuid primary key references public.recipes (id) on delete cascade,
  token text not null unique
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);

-- ============ 権限判定の関数 ============
create function private.is_group_member(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members
    where group_id = gid and user_id = (select auth.uid()));
$$;

create function private.is_group_owner(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members
    where group_id = gid and user_id = (select auth.uid()) and role = 'owner');
$$;

create function private.shares_group_with(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members me
    join public.group_members other on other.group_id = me.group_id
    where me.user_id = (select auth.uid()) and other.user_id = uid);
$$;

create function private.is_recipe_owner(rid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.recipes
    where id = rid and owner_id = (select auth.uid()));
$$;

create function private.in_my_groups(rid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.recipe_groups rg
    join public.group_members gm on gm.group_id = rg.group_id
    where rg.recipe_id = rid and gm.user_id = (select auth.uid()));
$$;

create function private.can_view_image(path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.recipes r
    where r.image_path = path
      and (r.owner_id = (select auth.uid()) or private.in_my_groups(r.id)));
$$;

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated;

-- ============ 自動処理 ============
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(
    nullif(left(trim(new.raw_user_meta_data ->> 'display_name'), 40), ''), 'ななし'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;
create trigger recipes_touch before update on public.recipes
  for each row execute function private.touch_updated_at();

-- グループを抜けた人のレシピは、そのグループから外す
create function private.unshare_on_leave() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.recipe_groups rg using public.recipes r
  where rg.recipe_id = r.id and rg.group_id = old.group_id and r.owner_id = old.user_id;
  return old;
end $$;
create trigger group_members_unshare after delete on public.group_members
  for each row execute function private.unshare_on_leave();

revoke all on function private.handle_new_user(), private.touch_updated_at(),
  private.unshare_on_leave() from public;

-- ============ アプリから呼ぶ関数 (supabase.rpc) ============
create function public.create_group(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  if auth.uid() is null then raise exception 'login required'; end if;
  insert into public.groups (name) values (trim(p_name)) returning id into gid;
  insert into public.group_members (group_id, user_id, role) values (gid, auth.uid(), 'owner');
  return gid;
end $$;

create function public.create_group_invite(p_group_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  if not private.is_group_owner(p_group_id) then raise exception 'not allowed'; end if;
  insert into public.group_invites (group_id) values (p_group_id) returning token into t;
  return t;
end $$;

-- 参加前の確認画面用。有効な招待だけグループ名を返す
create function public.get_invite(p_token text) returns table (group_id uuid, group_name text)
language sql stable security definer set search_path = '' as $$
  select g.id, g.name from public.group_invites i
  join public.groups g on g.id = i.group_id
  where i.token = p_token and i.expires_at > now();
$$;

create function public.join_group(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  if auth.uid() is null then raise exception 'login required'; end if;
  select group_id into gid from public.group_invites
    where token = p_token and expires_at > now();
  if gid is null then raise exception 'invalid or expired invite'; end if;
  insert into public.group_members (group_id, user_id) values (gid, auth.uid())
    on conflict do nothing;
  return gid;
end $$;

-- 未ログインで呼べるのはこれだけ。トークンが一致した1件だけ返す
create function public.get_shared_recipe(p_token text)
returns table (title text, description text, servings int, cook_minutes int,
  ingredients jsonb, steps jsonb, source_url text, image_path text, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.title, r.description, r.servings, r.cook_minutes,
    r.ingredients, r.steps, r.source_url, r.image_path, r.updated_at
  from public.recipe_share_links l join public.recipes r on r.id = l.recipe_id
  where l.token = p_token;
$$;

revoke all on function public.create_group(text), public.create_group_invite(uuid),
  public.get_invite(text), public.join_group(text), public.get_shared_recipe(text)
  from public, anon;
grant execute on function public.create_group(text), public.create_group_invite(uuid),
  public.get_invite(text), public.join_group(text) to authenticated;
grant execute on function public.get_shared_recipe(text) to anon, authenticated;

-- ============ RLS ============
alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_invites enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_groups enable row level security;
alter table public.recipe_share_links enable row level security;

revoke all on public.profiles, public.groups, public.group_members, public.group_invites,
  public.recipes, public.recipe_groups, public.recipe_share_links from anon, authenticated;

grant select, update (display_name) on public.profiles to authenticated;
grant select, delete, update (name) on public.groups to authenticated;
grant select, delete on public.group_members, public.group_invites to authenticated;
grant select, insert, update, delete on public.recipes to authenticated;
grant select, delete, insert (recipe_id, group_id) on public.recipe_groups to authenticated;
grant select, delete, insert (recipe_id) on public.recipe_share_links to authenticated;

create policy "自分と同じグループの人" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_group_with(id));
create policy "自分だけ変更" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "メンバーだけ閲覧" on public.groups for select to authenticated
  using (private.is_group_member(id));
create policy "オーナーだけ変更" on public.groups for update to authenticated
  using (private.is_group_owner(id)) with check (private.is_group_owner(id));
create policy "オーナーだけ削除" on public.groups for delete to authenticated
  using (private.is_group_owner(id));

create policy "メンバーだけ閲覧" on public.group_members for select to authenticated
  using (private.is_group_member(group_id));
-- メンバーは自分で抜けられる。オーナーは他人を外せるが、自分は抜けられない(グループごと削除)
create policy "退会と除名" on public.group_members for delete to authenticated
  using ((user_id = (select auth.uid()) and role = 'member')
    or (user_id <> (select auth.uid()) and private.is_group_owner(group_id)));

create policy "オーナーだけ閲覧" on public.group_invites for select to authenticated
  using (private.is_group_owner(group_id));
create policy "オーナーだけ取り消し" on public.group_invites for delete to authenticated
  using (private.is_group_owner(group_id));

create policy "本人か共有先グループ" on public.recipes for select to authenticated
  using (owner_id = (select auth.uid()) or private.in_my_groups(id));
create policy "本人だけ作成" on public.recipes for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "本人だけ編集" on public.recipes for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "本人だけ削除" on public.recipes for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "メンバーだけ閲覧" on public.recipe_groups for select to authenticated
  using (private.is_group_member(group_id));
create policy "自分のレシピを所属グループへ" on public.recipe_groups for insert to authenticated
  with check (private.is_recipe_owner(recipe_id) and private.is_group_member(group_id));
create policy "本人かグループのオーナーが外す" on public.recipe_groups for delete to authenticated
  using (private.is_recipe_owner(recipe_id) or private.is_group_owner(group_id));

create policy "本人だけ閲覧" on public.recipe_share_links for select to authenticated
  using (private.is_recipe_owner(recipe_id));
create policy "本人だけ発行" on public.recipe_share_links for insert to authenticated
  with check (private.is_recipe_owner(recipe_id));
create policy "本人だけ無効化" on public.recipe_share_links for delete to authenticated
  using (private.is_recipe_owner(recipe_id));

-- ============ 写真 (非公開バケット) ============
-- パスは {owner_id}/{recipe_id}/{ランダム名}.webp
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recipe-images', 'recipe-images', false, 5242880,
  array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "recipe-images 閲覧" on storage.objects for select to authenticated
  using (bucket_id = 'recipe-images'
    and ((storage.foldername(name))[1] = (select auth.uid())::text
      or private.can_view_image(name)));
create policy "recipe-images 追加" on storage.objects for insert to authenticated
  with check (bucket_id = 'recipe-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "recipe-images 削除" on storage.objects for delete to authenticated
  using (bucket_id = 'recipe-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text);
