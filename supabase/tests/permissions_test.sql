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
-- 件数の上限(コード LIMIT)で断られることを確かめる。ほかの理由のエラーでは合格にしない
create function pg_temp.limited(q text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when sqlstate 'LIMIT' then return; end;
  raise exception 'NG: %', label;
end $$;
-- 決まった制約で断られることを確かめる
create function pg_temp.violates(q text, con text, label text) returns void language plpgsql as $$
declare c text;
begin
  begin execute q; exception when check_violation then
    get stacked diagnostics c = constraint_name;
    if c = con then return; end if;
  end;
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

-- 除名と退会: 抜けると同時に招待がすべて消え、古い招待では戻れない
select pg_temp.login('a');
insert into ctx select 'club', public.create_group('クラブ');
insert into ctx select 'club1', public.create_group_invite(pg_temp.get('club')::uuid);
insert into ctx select 'club2', public.create_group_invite(pg_temp.get('club')::uuid);
select pg_temp.login('b');
select public.join_group(pg_temp.get('club1'));
insert into public.recipe_groups (recipe_id, group_id) values (pg_temp.get('recipe_b')::uuid, pg_temp.get('club')::uuid);
select pg_temp.login('c');
select public.join_group(pg_temp.get('club1'));
with d as (delete from public.group_invites returning 1)
  select pg_temp.ok(count(*) = 0, 'メンバーが招待を消せる') from d;

select pg_temp.login('a');
delete from public.group_members where group_id = pg_temp.get('club')::uuid and user_id = '00000000-0000-4000-8000-00000000000b';
select pg_temp.ok((select count(*) = 0 from public.group_invites where group_id = pg_temp.get('club')::uuid), '除名で招待がすべて消える');
select pg_temp.ok((select count(*) > 0 from public.group_invites where group_id = pg_temp.get('friends')::uuid), 'ほかのグループの招待は消えない');
select pg_temp.ok((select count(*) = 2 from public.group_members where group_id = pg_temp.get('club')::uuid), 'ほかのメンバーは残る');
select pg_temp.ok((select count(*) = 0 from public.recipe_groups where group_id = pg_temp.get('club')::uuid), '除名した人のレシピは外れる');
select pg_temp.login('b');
select pg_temp.denied(format('select public.join_group(%L)', pg_temp.get('club1')), '除名された人が、参加に使った招待で戻れる');
select pg_temp.denied(format('select public.join_group(%L)', pg_temp.get('club2')), '除名された人が、別の招待で戻れる');

select pg_temp.login('a');
insert into ctx select 'club3', public.create_group_invite(pg_temp.get('club')::uuid);
select pg_temp.login('c');
delete from public.group_members where group_id = pg_temp.get('club')::uuid and user_id = auth.uid();
select pg_temp.denied(format('select public.join_group(%L)', pg_temp.get('club3')), '退会した人が古い招待で戻れる');

-- オーナーが招待をすべて無効にする。新しい招待ならまた参加できる
select pg_temp.login('a');
insert into ctx select 'club4', public.create_group_invite(pg_temp.get('club')::uuid);
delete from public.group_invites where group_id = pg_temp.get('club')::uuid;
insert into ctx select 'club5', public.create_group_invite(pg_temp.get('club')::uuid);
select pg_temp.login('b');
select pg_temp.denied(format('select public.join_group(%L)', pg_temp.get('club4')), '無効にした招待で参加できる');
select pg_temp.ok(public.join_group(pg_temp.get('club5')) is not null, '新しい招待なら、また参加できる');

-- 共有は、RLSを通らない保存でも、レシピの持ち主がメンバーのときだけ
reset role;
select pg_temp.denied(format('insert into public.recipe_groups (recipe_id, group_id) values (%L, %L)',
  pg_temp.get('recipe_c'), pg_temp.get('club')), 'メンバーでない人のレシピを共有できる');
set local role authenticated;

-- グループごと削除しても止まらない
select pg_temp.login('a');
delete from public.groups where id = pg_temp.get('club')::uuid;
select pg_temp.ok((select count(*) = 0 from public.group_invites where group_id = pg_temp.get('club')::uuid), 'グループを削除すると招待も消える');

-- ============ 上限 ============
-- 1件の大きさ。ちょうどは保存でき、1文字でも超えると断る。["…"] の記号が4文字、[{"name": "…"}] が14文字
select pg_temp.login('c');
insert into public.recipes (title, ingredients, steps, source_url) values ('上限ちょうど',
  jsonb_build_array(jsonb_build_object('name', repeat('あ', 40000 - 14))),
  jsonb_build_array(repeat('あ', 450000 - 4)), 'https://' || repeat('a', 2000 - 8));
select pg_temp.violates('insert into public.recipes (title, ingredients) values (''x'', jsonb_build_array(jsonb_build_object(''name'', repeat(''あ'', 40000 - 13))))', 'ingredients_size', '大きすぎる材料を保存できる');
select pg_temp.violates('insert into public.recipes (title, steps) values (''x'', jsonb_build_array(repeat(''あ'', 450000 - 3)))', 'steps_size', '大きすぎる手順を保存できる');
select pg_temp.violates('insert into public.recipes (title, source_url) values (''x'', ''https://'' || repeat(''a'', 2000 - 7))', 'source_url_size', '長すぎるURLを保存できる');
select pg_temp.violates('update public.recipes set steps = jsonb_build_array(repeat(''あ'', 450000 - 3))', 'steps_size', '編集で大きすぎる手順にできる');
-- 画面で許す最大。全部が「"」で、文字にすると2倍になっても保存できる
insert into public.recipes (title, ingredients, steps) select '画面の最大',
  jsonb_agg(jsonb_build_object('name', repeat('"', 100), 'amount', repeat('"', 50))),
  jsonb_agg(repeat('"', 2000)) from generate_series(1, 100);

-- レシピは1人1000件
insert into public.recipes (title) select 'x' from generate_series(1, 1000 - (select count(*) from public.recipes where owner_id = auth.uid()));
select pg_temp.ok((select count(*) = 1000 from public.recipes where owner_id = auth.uid()), 'レシピは1000件まで作れる');
select pg_temp.limited('insert into public.recipes (title) values (''x'')', '1001件目のレシピを作れる');
select pg_temp.login('b');
insert into public.recipes (title) values ('ほかの人の上限には関係しない');
select pg_temp.limited('insert into public.recipes (title) select ''x'' from generate_series(1, 1001)', 'まとめて送ると上限を超えられる');

-- 作れるグループは1人20個
select public.create_group('x') from generate_series(1, 20);
select pg_temp.limited('select public.create_group(''x'')', '21個目のグループを作れる');
select pg_temp.login('a');
insert into ctx select 'invite3', public.create_group_invite(pg_temp.get('friends')::uuid);
select pg_temp.login('b');
select pg_temp.ok(public.join_group(pg_temp.get('invite3')) is not null, '20個作った人も、招待されたグループには入れる');

-- 招待は1グループ30件。期限切れは数えない
select pg_temp.login('a');
select public.create_group_invite(pg_temp.get('family')::uuid) from generate_series(1, 30);
select pg_temp.ok((select count(*) = 30 from public.group_invites where group_id = pg_temp.get('family')::uuid), '期限切れの招待は片付き、30件まで作れる');
select pg_temp.limited(format('select public.create_group_invite(%L)', pg_temp.get('family')), '31件目の招待を作れる');
select pg_temp.ok(public.create_group_invite(pg_temp.get('friends')::uuid) is not null, '別のグループの招待は作れる');
reset role;
update public.group_invites set expires_at = now() - interval '1 minute' where group_id = pg_temp.get('family')::uuid;
set local role authenticated;
select pg_temp.login('a');
select pg_temp.ok(public.create_group_invite(pg_temp.get('family')::uuid) is not null, '期限が切れたらまた作れる');

-- 写真: 自分のレシピのフォルダに、決まった形の名前だけ
select pg_temp.login('c');
insert into ctx select 'dir_c', '00000000-0000-4000-8000-00000000000c/' || pg_temp.get('recipe_c') || '/';
insert into storage.objects (bucket_id, name) values
  ('recipe-images', pg_temp.get('dir_c') || '00000000-0000-4000-8000-0000000000aa.jpg'),
  ('recipe-images', pg_temp.get('dir_c') || '00000000-0000-4000-8000-0000000000aa-s.jpg');
select pg_temp.denied(format('insert into storage.objects (bucket_id, name) values (''recipe-images'', %L)', path), 'この名前で写真を保存できる: ' || path)
from (select pg_temp.get('dir_c') as d, '00000000-0000-4000-8000-0000000000bb' as n) v,
  lateral unnest(array[
    d || 'x.jpg', d || n || '.png', d || n || '-l.jpg', d || n || '.jpg.html', d || upper(n) || '.jpg', d || n || E'.jpg\n',
    d || 'sub/' || n || '.jpg', d || '../' || n || '.jpg',
    '00000000-0000-4000-8000-00000000000c/' || n || '.jpg',
    '00000000-0000-4000-8000-00000000000c/' || n || '/' || n || '.jpg',
    '00000000-0000-4000-8000-00000000000c/' || pg_temp.get('recipe') || '/' || n || '.jpg',
    '00000000-0000-4000-8000-00000000000a/' || pg_temp.get('recipe') || '/' || n || '.jpg']) as path;

-- 写真は1人2200ファイル
insert into storage.objects (bucket_id, name)
  select 'recipe-images', pg_temp.get('dir_c') || gen_random_uuid() || '.jpg' from generate_series(1, 2198);
select pg_temp.ok((select count(*) = 2200 from storage.objects where bucket_id = 'recipe-images'
  and starts_with(name, pg_temp.get('dir_c'))), '写真は2200ファイルまで保存できる');
select pg_temp.denied(format('insert into storage.objects (bucket_id, name) values (''recipe-images'', %L)',
  pg_temp.get('dir_c') || gen_random_uuid() || '.jpg'), '2201ファイル目の写真を保存できる');
select pg_temp.login('a');
insert into storage.objects (bucket_id, name) values ('recipe-images', replace(pg_temp.get('img'), '.jpg', '-s.jpg'));

reset role;
select '全項目OK' as result;
rollback;
