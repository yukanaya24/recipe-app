-- 権限テスト。Supabase の SQL Editor に全文を貼って実行できる。
-- 最後に ROLLBACK するのでデータは残らない。問題があれば NG: ... のエラーで止まる。
-- 登場人物: A=作者, B=Aと同じ家族グループ, C=別グループだけの人
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', 'a@test.invalid', '{"display_name":"A"}'),
  ('00000000-0000-4000-8000-00000000000b', 'b@test.invalid', '{"display_name":"B"}'),
  ('00000000-0000-4000-8000-00000000000c', 'c@test.invalid', '{}');

create temp table ctx (k text primary key, v text);
grant all on ctx to anon, authenticated;

create function pg_temp.login(u text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-4000-8000-00000000000' || u, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'NG: %', label; end if; end $$;
create function pg_temp.denied(q text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then return; end;
  raise exception 'NG: %', label;
end $$;
create function pg_temp.get(key text) returns text language sql as $$ select v from ctx where k = key $$;

set local role authenticated;

-- A: グループ2つ(家族・友人)とレシピを作る
select pg_temp.login('a');
insert into ctx select 'family', public.create_group('家族');
insert into ctx select 'friends', public.create_group('友人');
with r as (insert into public.recipes (title, ingredients, steps)
  values ('カレー', '[{"name":"玉ねぎ","amount":"1個"}]', '["切る","煮る"]') returning id)
insert into ctx select 'recipe', id from r;
select pg_temp.ok((select count(*) = 1 from public.recipes where search_text ilike '%玉ねぎ%'), '材料で検索できる');
insert into ctx select 'invite', public.create_group_invite(pg_temp.get('family')::uuid);
insert into ctx select 'invite2', public.create_group_invite(pg_temp.get('friends')::uuid);

-- B: 参加前は何も見えない → 招待で参加
select pg_temp.login('b');
select pg_temp.ok((select count(*) = 0 from public.groups), '参加前はグループが見えない');
select pg_temp.denied('select public.join_group(''wrong'')', 'でたらめな招待で参加できる');
select pg_temp.ok((select group_name = '家族' from public.get_invite(pg_temp.get('invite'))), '招待確認画面');
select public.join_group(pg_temp.get('invite'));
select public.join_group(pg_temp.get('invite'));
select pg_temp.ok((select count(*) = 1 from public.groups), '参加した1グループだけ見える');
select pg_temp.ok((select count(*) = 0 from public.recipes), '未共有レシピは見えない');
select pg_temp.denied(format('select public.create_group_invite(%L)', pg_temp.get('family')), 'メンバーが招待を発行できる');

-- C: 友人グループだけに参加
select pg_temp.login('c');
select public.join_group(pg_temp.get('invite2'));
select pg_temp.ok((select display_name = 'ななし' from public.profiles
  where id = '00000000-0000-4000-8000-00000000000c'), '表示名の初期値');

-- A: 写真つきで家族グループにだけ共有
select pg_temp.login('a');
insert into ctx select 'img', '00000000-0000-4000-8000-00000000000a/' || pg_temp.get('recipe') || '/00000000-0000-4000-8000-0000000000ff.jpg';
insert into storage.objects (bucket_id, name) values ('recipe-images', pg_temp.get('img'));
update public.recipes set image_path = pg_temp.get('img');
insert into public.recipe_groups (recipe_id, group_id) values (pg_temp.get('recipe')::uuid, pg_temp.get('family')::uuid);
select pg_temp.ok((select count(*) = 3 from public.profiles), '掛け持ち先の全員が見える');

select pg_temp.login('b');
select pg_temp.ok((select count(*) = 1 from public.recipes), '共有先のBに見える');
select pg_temp.ok((select count(*) = 1 from storage.objects where bucket_id = 'recipe-images'), 'Bに写真が見える');
select pg_temp.ok((select count(*) = 2 from public.profiles), 'Bに別グループのCは見えない');
select pg_temp.ok(private.can_view_image(replace(pg_temp.get('img'), '.jpg', '-s.jpg')), 'Bに縮小写真が見える');
select pg_temp.ok((select cardinality(mates) = 1 and color is not null from public.recipes), '具材と色が割り当てられる');
with u as (update public.recipes set title = 'x' returning 1)
  select pg_temp.ok(count(*) = 0, 'Bが他人のレシピを編集できる') from u;
with d as (delete from public.recipes returning 1)
  select pg_temp.ok(count(*) = 0, 'Bが他人のレシピを削除できる') from d;
select pg_temp.denied(format('insert into public.recipe_share_links (recipe_id) values (%L)', pg_temp.get('recipe')), 'Bが公開リンクを発行できる');
select pg_temp.denied(format('insert into storage.objects (bucket_id, name) values (''recipe-images'', %L)', pg_temp.get('img') || '2'), 'BがAのフォルダに保存できる');
select pg_temp.denied(format('insert into public.recipes (title, image_path) values (''盗用'', %L)', pg_temp.get('img')), 'BがAの写真を自分のレシピに使える');
select pg_temp.denied('insert into public.recipes (title, owner_id) values (''なりすまし'', ''00000000-0000-4000-8000-00000000000a'')', 'BがAとして投稿できる');
select pg_temp.denied(format('insert into public.group_members (group_id, user_id) values (%L, ''00000000-0000-4000-8000-00000000000b'')', pg_temp.get('friends')), '招待なしで参加できる');
update public.profiles set mate = 'nasu';
select pg_temp.ok((select count(*) = 1 from public.profiles where mate = 'nasu' and display_name = 'B') and (select count(*) = 0 from public.profiles where mate = 'nasu' and display_name = 'A' and id = auth.uid()), '自分の具材だけ変わる');
select pg_temp.denied('update public.profiles set mate = ''ufo''', '存在しない具材を選べる');
select pg_temp.denied('insert into public.recipes (title, mates) values (''x'', array[''ninjin'',''ninjin'',''ninjin'',''ninjin''])', '具材を4つ付けられる');
select pg_temp.denied('insert into public.recipes (title, mates) values (''x'', array[]::text[])', '具材なしにできる');
select pg_temp.denied('update public.group_members set role = ''owner''', 'メンバーが自分をオーナーにできる');

select pg_temp.login('c');
select pg_temp.ok((select count(*) = 0 from public.recipes), '別グループのCにレシピは見えない');
select pg_temp.ok((select count(*) = 0 from storage.objects where bucket_id = 'recipe-images'), 'Cに写真は見えない');
select pg_temp.ok(not private.can_view_image(replace(pg_temp.get('img'), '.jpg', '-s.jpg')), 'Cに縮小写真は見えない');
select pg_temp.ok((select count(*) = 0 from public.recipe_groups), 'Cに共有状況は見えない');
select pg_temp.ok((select bool_and(public.use_import_quota()) from generate_series(1, 30)), '取り込み30回まで');
select pg_temp.ok(not public.use_import_quota(), '取り込み31回目は断る');
with r as (insert into public.recipes (title) values ('Cのレシピ') returning id)
insert into ctx select 'recipe_c', id from r;
select pg_temp.denied(format('insert into public.recipe_groups (recipe_id, group_id) values (%L, %L)',
  pg_temp.get('recipe_c'), pg_temp.get('family')), 'Cが所属外グループに投稿できる');

select pg_temp.denied(format('update public.recipes set image_path = %L where id = %L',
  '00000000-0000-4000-8000-00000000000c/' || pg_temp.get('recipe_c') || '/../../' || pg_temp.get('img'),
  pg_temp.get('recipe_c')), '「../」で他人の写真を指せる');

-- 公開リンク: 発行 → 未ログインで閲覧 → 無効化
select pg_temp.login('a');
select pg_temp.denied(format('insert into public.recipe_share_links (recipe_id, token) values (%L, ''1'')', pg_temp.get('recipe')), '弱いトークンを指定できる');
with l as (insert into public.recipe_share_links (recipe_id) values (pg_temp.get('recipe')::uuid) returning token)
insert into ctx select 'link', token from l;
select pg_temp.login('b');
select pg_temp.ok((select count(*) = 0 from public.recipe_share_links), 'リンクは本人にしか見えない');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select pg_temp.ok((select title = 'カレー' from public.get_shared_recipe(pg_temp.get('link'))), 'リンクで見える');
select pg_temp.ok((select count(*) = 0 from public.get_shared_recipe('wrong')), 'でたらめなリンクでは見えない');
select pg_temp.denied('select * from public.recipes', '未ログインで一覧を取れる');
select pg_temp.denied('select * from public.groups', '未ログインでグループを取れる');
select pg_temp.denied('select public.create_group(''x'')', '未ログインでグループを作れる');
select pg_temp.denied('select public.use_import_quota()', '未ログインで取り込みを使える');

set local role authenticated;
select pg_temp.login('a');
delete from public.recipe_share_links;
select pg_temp.ok((select count(*) = 0 from public.get_shared_recipe(pg_temp.get('link'))), '無効化したリンクは見えない');

-- 期限切れの招待
reset role;
update public.group_invites set expires_at = now() - interval '1 minute' where token = pg_temp.get('invite');
set local role authenticated;
select pg_temp.login('c');
select pg_temp.denied(format('select public.join_group(%L)', pg_temp.get('invite')), '期限切れの招待で参加できる');

-- 退会: Bが抜けると、Bの投稿は外れ、BからAのレシピも見えなくなる
select pg_temp.login('b');
with r as (insert into public.recipes (title) values ('Bのレシピ') returning id)
insert into ctx select 'recipe_b', id from r;
insert into public.recipe_groups (recipe_id, group_id) values (pg_temp.get('recipe_b')::uuid, pg_temp.get('family')::uuid);
delete from public.group_members where user_id = '00000000-0000-4000-8000-00000000000b';
select pg_temp.ok((select count(*) = 1 from public.recipes), '退会後は自分のレシピだけ見える');
select pg_temp.login('a');
select pg_temp.ok((select count(*) = 1 from public.recipes), '退会した人のレシピは見えない');
with d as (delete from public.group_members where user_id = '00000000-0000-4000-8000-00000000000a' returning 1)
  select pg_temp.ok(count(*) = 0, 'オーナーが抜けて管理者不在になる') from d;

reset role;
select '全項目OK' as result;
rollback;
