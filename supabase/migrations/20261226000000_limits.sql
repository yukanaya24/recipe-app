-- 大量の保存で困らないように、DB側にも上限を付ける。画面を通さない保存も、ここで止まる。
-- 件数の上限を超えたときのエラーは、コード LIMIT で見分ける。

-- ============ 1件の大きさ ============
-- 画面で許す最大(材料100行、手順100行×2000文字)は、記号が多くても収まる
alter table public.recipes
  add constraint ingredients_size check (char_length(ingredients::text) <= 40000),
  add constraint steps_size check (char_length(steps::text) <= 450000),
  add constraint source_url_size check (char_length(source_url) <= 2000);

-- ============ レシピは1人1000件まで ============
create function private.limit_recipes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- 同時に保存しても数え間違えないよう、本人の行で順番待ちにする
  perform 1 from public.profiles where id = new.owner_id for no key update;
  if (select count(*) from public.recipes where owner_id = new.owner_id) > 1000 then
    raise exception 'too many recipes' using errcode = 'LIMIT';
  end if;
  return null;
end $$;
revoke all on function private.limit_recipes() from public;
create trigger recipes_limit after insert on public.recipes
  for each row execute function private.limit_recipes();

-- ============ 作れるグループは1人20個まで ============
-- 数えるのは自分がオーナーのグループだけ。招待されて入る数には関係しない
create or replace function public.create_group(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  if auth.uid() is null then raise exception 'login required'; end if;
  perform 1 from public.profiles where id = auth.uid() for no key update;
  if (select count(*) from public.group_members where user_id = auth.uid() and role = 'owner') >= 20 then
    raise exception 'too many groups' using errcode = 'LIMIT';
  end if;
  insert into public.groups (name) values (trim(p_name)) returning id into gid;
  insert into public.group_members (group_id, user_id, role) values (gid, auth.uid(), 'owner');
  return gid;
end $$;

-- ============ 使える招待は1グループ30件まで ============
-- 期限切れは使えないので、新しく作るときに片付ける
create or replace function public.create_group_invite(p_group_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  if not private.is_group_owner(p_group_id) then raise exception 'not allowed'; end if;
  perform 1 from public.groups where id = p_group_id for no key update;
  delete from public.group_invites where group_id = p_group_id and expires_at <= now();
  if (select count(*) from public.group_invites where group_id = p_group_id) >= 30 then
    raise exception 'too many invites' using errcode = 'LIMIT';
  end if;
  insert into public.group_invites (group_id) values (p_group_id) returning token into t;
  return t;
end $$;

-- ============ 写真 ============
-- 保存できるのは {自分}/{自分のレシピ}/{uuid}.jpg と、縮小した {uuid}-s.jpg だけ。
-- 1人2200ファイルまで(1000レシピ×2サイズ + 差し替え中の余裕)
create function private.can_add_image(path text) returns boolean
language sql volatile security definer set search_path = '' as $$
  select path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}(-s)?\.jpg$'
    and exists (select 1 from public.recipes r
      where r.owner_id = (select auth.uid())
        and starts_with(path, r.owner_id::text || '/' || r.id::text || '/'))
    and (select count(*) from storage.objects o
      where o.bucket_id = 'recipe-images'
        and starts_with(o.name, (select auth.uid())::text || '/')) < 2200;
$$;
revoke all on function private.can_add_image(text) from public;
grant execute on function private.can_add_image(text) to authenticated;

alter policy "recipe-images 追加" on storage.objects
  with check (bucket_id = 'recipe-images' and private.can_add_image(name));
