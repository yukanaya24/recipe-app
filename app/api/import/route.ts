import { z } from "zod";
import { fail } from "@/lib/fail";
import { parseRecipe, type RecipeDraft } from "@/lib/import/parse-recipe";
import { checkUrl, fetchHtml } from "@/lib/import/safe-fetch";
import { createClient, getUserId } from "@/lib/supabase/server";

export type ImportResult = RecipeDraft & { sourceUrl: string };

/** URLからレシピの下書きを返すだけ。保存はしない */
export async function POST(request: Request) {
  const answer = (body: object, status = 200) =>
    Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  if (!(await getUserId()))
    return answer({ error: "ログインが切れました。もう一度ログインしてください" }, 401);

  const input = z
    .object({ url: z.string().trim().max(2000) })
    .safeParse(await request.json().catch(() => null));
  let sourceUrl: string;
  try {
    sourceUrl = checkUrl(input.success ? input.data.url : "").href;
  } catch {
    return answer({ error: "URLを確認してください。https:// から始まるものが使えます" }, 400);
  }

  const { data: allowed, error } = await (await createClient()).rpc("use_import_quota");
  if (error) return answer(fail("import quota", error, "読み取れませんでした。もう一度お試しください"), 500);
  if (!allowed) return answer({ error: "読み取りは1時間に30回までです。時間をおいてお試しください" }, 429);

  try {
    const { html } = await fetchHtml(sourceUrl);
    return answer({ ...parseRecipe(html), sourceUrl } satisfies ImportResult);
  } catch (e) {
    // 拒否されたページは回避せず、URLだけを入れて手入力してもらう
    fail("import", e, "");
    return answer({
      title: "",
      servings: null,
      cookMinutes: null,
      ingredients: [],
      steps: [],
      complete: false,
      sourceUrl,
    } satisfies ImportResult);
  }
}
