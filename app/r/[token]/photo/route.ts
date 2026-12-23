import { createClient } from "@/lib/supabase/server";
import { downloadSharedPhoto } from "@/lib/supabase/shared-photo";

/** 公開リンクの写真。リンクを無効にしたら早めに見えなくなるよう、キャッシュは短め */
export async function GET(_: Request, ctx: RouteContext<"/r/[token]/photo">) {
  const { token } = await ctx.params;
  const none = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!/^[0-9a-f]{64}$/.test(token)) return none();
  const { data } = await (await createClient()).rpc("get_shared_recipe", { p_token: token }).maybeSingle();
  const path = (data as { image_path: string | null } | null)?.image_path;
  const photo = path ? await downloadSharedPhoto(path) : null;
  if (!photo) return none();
  return new Response(photo, {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=300" },
  });
}
