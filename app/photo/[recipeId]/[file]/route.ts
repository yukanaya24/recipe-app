import { z } from "zod";
import { isPhotoName } from "@/lib/photo";
import { createClient, getUserId } from "@/lib/supabase/server";

/** ログイン中の人の権限(RLS)で写真を読み、長くキャッシュできる形で返す */
export async function GET(_: Request, ctx: RouteContext<"/photo/[recipeId]/[file]">) {
  const { recipeId, file } = await ctx.params;
  const none = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!z.uuid().safeParse(recipeId).success || !isPhotoName(file) || !(await getUserId())) return none();

  const supabase = await createClient();
  const { data: recipe } = await supabase
    .from("recipes")
    .select("image_path")
    .eq("id", recipeId)
    .maybeSingle();
  const base = recipe?.image_path as string | null | undefined;
  if (!base?.endsWith(`/${file.replace(/-s\.jpg$/, ".jpg")}`)) return none();

  const { data } = await supabase.storage
    .from("recipe-images")
    .download(base.slice(0, base.lastIndexOf("/") + 1) + file);
  if (!data) return none();
  return new Response(data, {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
