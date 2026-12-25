-- メンバーが抜けたら(除名でも退会でも)、そのグループの招待をすべて消す。
-- 参加、除名、退会、共有は、groups の行をロックしてグループごとに順番待ちにする。
-- 順番が来てから資格を確かめ直すので、同時に起きても、抜けた人やそのレシピは残らない。

-- ============ 除名と退会 ============
-- 消す前に順番待ちをする。消した後だと、参加の処理とお互いに待ち合って止まることがある
create function private.lock_group_on_leave() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.groups where id = old.group_id for no key update;
  return old;
end $$;
create trigger group_members_lock before delete on public.group_members
  for each row execute function private.lock_group_on_leave();

-- 抜けた人のレシピをグループから外し、招待をすべて消す
create or replace function private.unshare_on_leave() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.recipe_groups rg using public.recipes r
  where rg.recipe_id = r.id and rg.group_id = old.group_id and r.owner_id = old.user_id;
  delete from public.group_invites where group_id = old.group_id;
  return old;
end $$;

-- ============ 参加 ============
create or replace function public.join_group(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  if auth.uid() is null then raise exception 'login required'; end if;
  select group_id into gid from public.group_invites
    where token = p_token and expires_at > now();
  if gid is null then raise exception 'invalid or expired invite'; end if;
  perform 1 from public.groups where id = gid for no key update;
  -- 待っている間に消されていないか確かめ、参加が終わるまで消せないようにする
  perform 1 from public.group_invites where token = p_token and expires_at > now() for key share;
  if not found then raise exception 'invalid or expired invite'; end if;
  insert into public.group_members (group_id, user_id) values (gid, auth.uid())
    on conflict do nothing;
  return gid;
end $$;

-- ============ レシピの共有 ============
create function private.check_member_on_share() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.groups where id = new.group_id for no key update;
  if not exists (select 1 from public.recipes r
    join public.group_members gm on gm.user_id = r.owner_id
    where r.id = new.recipe_id and gm.group_id = new.group_id) then
    raise exception 'not a member';
  end if;
  return new;
end $$;
create trigger recipe_groups_member before insert on public.recipe_groups
  for each row execute function private.check_member_on_share();

revoke all on function private.lock_group_on_leave(), private.check_member_on_share() from public;
