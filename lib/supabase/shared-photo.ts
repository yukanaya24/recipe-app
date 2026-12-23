import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { isPhotoPath } from "@/lib/photo";

/**
 * 公開リンクの写真を読む。SUPABASE_SECRET_KEY を使ってよいのはこのファイルだけ。
 * path は必ず get_shared_recipe が返した値を渡す。利用者の入力を渡さない。
 */
export async function downloadSharedPhoto(path: string): Promise<Blob | null> {
  // 「../」などで別の人の写真を指すパスを、鍵を使う前に断る
  if (!isPhotoPath(path)) return null;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY が設定されていません");
  const admin = createClient(env.url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data } = await admin.storage.from("recipe-images").download(path);
  return data;
}
