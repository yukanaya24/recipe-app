"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { fail, isLimit, LOGIN_AGAIN, type Result } from "@/lib/fail";
import { id as idInput, type RecipeInput, recipeError, recipeInput } from "@/lib/input";
import { isPhotoName, thumbPath } from "@/lib/photo";
import { createClient, getUserId } from "@/lib/supabase/server";

const GONE = "レシピが見つかりません。削除された可能性があります";
type Client = Awaited<ReturnType<typeof createClient>>;

async function removePhoto(supabase: Client, path: string) {
  const { error } = await supabase.storage.from("recipe-images").remove([path, thumbPath(path)]);
  if (error) fail("photo remove", error, "");
}

/** 作成(id が null)と編集。写真は保存のあとに setPhoto で付ける */
export async function saveRecipe(
  id: string | null,
  value: RecipeInput,
): Promise<{ error: string } | { id: string; userId: string }> {
  const userId = await getUserId();
  if (!userId) return { error: LOGIN_AGAIN };
  const input = recipeInput.safeParse(value);
  if (!input.success) return { error: recipeError(input.error) };
  if (id !== null && !idInput.safeParse(id).success) return { error: GONE };

  const { sourceUrl, cookMinutes, mates, ...rest } = input.data;
  const row = {
    ...rest,
    cook_minutes: cookMinutes,
    source_url: sourceUrl,
    // 0人のときは送らず、DBの初期値(1人をランダム)に任せる
    ...(mates.length ? { mates } : {}),
  };
  const table = (await createClient()).from("recipes");
  const { data, error } = await (id
    ? table.update(row).eq("id", id).eq("owner_id", userId)
    : table.insert(row)
  )
    .select("id")
    .maybeSingle();
  if (error)
    return fail(
      "recipe save",
      error,
      isLimit(error)
        ? "レシピは1人1000件までです。使わないレシピを削除してから、もう一度保存してください"
        : "保存できませんでした。もう一度お試しください",
    );
  if (!data) return { error: GONE };
  revalidatePath("/", "layout");
  return { id: data.id as string, userId };
}

/** 写真を付ける・差し替える・外す(path が null)。古い写真は2サイズとも消す */
export async function setPhoto(id: string, path: string | null): Promise<Result> {
  const userId = await getUserId();
  if (!userId) return { error: LOGIN_AGAIN };
  if (!idInput.safeParse(id).success) return { error: GONE };
  if (path !== null) {
    const file = path.slice(`${userId}/${id}/`.length);
    if (path !== `${userId}/${id}/${file}` || !isPhotoName(file) || file.endsWith("-s.jpg"))
      return { error: "写真を保存できませんでした" };
  }
  const supabase = await createClient();
  const { data: old } = await supabase
    .from("recipes")
    .select("image_path")
    .eq("id", id)
    .eq("owner_id", userId)
    .maybeSingle();
  if (!old) return { error: GONE };
  const { data, error } = await supabase
    .from("recipes")
    .update({ image_path: path })
    .eq("id", id)
    .eq("owner_id", userId)
    .select("id");
  if (error || !data.length) return fail("photo set", error, "写真を保存できませんでした");
  if (old.image_path && old.image_path !== path) await removePhoto(supabase, old.image_path as string);
  revalidatePath("/", "layout");
  return {};
}

export async function deleteRecipe(id: string): Promise<Result> {
  const userId = await getUserId();
  if (!userId) return { error: LOGIN_AGAIN };
  if (!idInput.safeParse(id).success) return { error: GONE };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recipes")
    .delete()
    .eq("id", id)
    .eq("owner_id", userId)
    .select("image_path")
    .maybeSingle();
  if (error) return fail("recipe delete", error, "削除できませんでした。もう一度お試しください");
  if (data?.image_path) await removePhoto(supabase, data.image_path as string);
  revalidatePath("/", "layout");
  redirect("/recipes");
}

const SHARE_FAILED = "変更できませんでした。もう一度お試しください";

export async function setGroupShare(recipeId: string, groupId: string, on: boolean): Promise<Result> {
  if (!(await getUserId())) return { error: LOGIN_AGAIN };
  if (!idInput.safeParse(recipeId).success || !idInput.safeParse(groupId).success)
    return { error: SHARE_FAILED };
  const table = (await createClient()).from("recipe_groups");
  const row = { recipe_id: recipeId, group_id: groupId };
  const { error } = on === true ? await table.insert(row) : await table.delete().match(row);
  // 23505: 別の画面ですでに共有済み
  if (error && error.code !== "23505") return fail("share group", error, SHARE_FAILED);
  revalidatePath("/", "layout");
  return {};
}

export async function setPublicLink(recipeId: string, on: boolean): Promise<Result> {
  if (!(await getUserId())) return { error: LOGIN_AGAIN };
  if (!idInput.safeParse(recipeId).success) return { error: SHARE_FAILED };
  const table = (await createClient()).from("recipe_share_links");
  const { error } =
    on === true
      ? await table.insert({ recipe_id: recipeId })
      : await table.delete().eq("recipe_id", recipeId);
  if (error && error.code !== "23505") return fail("share link", error, SHARE_FAILED);
  revalidatePath("/", "layout");
  return {};
}
