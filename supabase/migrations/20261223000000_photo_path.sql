-- 写真のパスを {owner_id}/{recipe_id}/{uuid}.jpg の形だけにする。
-- これまでは先頭しか見ておらず、「../」を混ぜると他の人の写真を指せた。
alter table public.recipes drop constraint image_path_is_own;
alter table public.recipes add constraint image_path_is_own check (
  image_path is null
  or image_path ~ ('^' || owner_id::text || '/' || id::text || '/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.jpg$')
);
