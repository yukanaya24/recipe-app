"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, LOGIN_AGAIN, type Result } from "@/lib/fail";
import { displayName, mate } from "@/lib/input";
import { createClient, getUserId } from "@/lib/supabase/server";

export async function updateProfile(
  _: Result & { ok?: boolean },
  form: FormData,
): Promise<Result & { ok?: boolean }> {
  const userId = await getUserId();
  if (!userId) return { error: LOGIN_AGAIN };
  const input = z.object({ display_name: displayName, mate }).safeParse(Object.fromEntries(form));
  if (!input.success) return { error: "表示名を、1〜40文字で入れてください" };
  const { error } = await (await createClient()).from("profiles").update(input.data).eq("id", userId);
  if (error) return fail("profile update", error, "保存できませんでした。もう一度お試しください");
  revalidatePath("/", "layout");
  return { ok: true };
}
