"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { fail, type Result } from "@/lib/fail";
import { displayName, mate } from "@/lib/input";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

const text = (form: FormData, key: string) => String(form.get(key) ?? "");
const BUSY = "試した回数が多すぎます。しばらく待ってから、もう一度お試しください";

export async function login(_: Result, form: FormData): Promise<Result> {
  const input = z
    .object({ email: z.email().max(254), password: z.string().min(1).max(200) })
    .safeParse({ email: text(form, "email").trim(), password: text(form, "password") });
  const wrong = "メールアドレスかパスワードが違います";
  if (!input.success) return { error: wrong };
  const { error } = await (await createClient()).auth.signInWithPassword(input.data);
  if (error) return fail("login", error, error.status === 429 ? BUSY : wrong);
  redirect(safeNext(text(form, "next")));
}

export async function signUp(_: Result, form: FormData): Promise<Result> {
  const input = z
    .object({
      email: z.email().max(254),
      password: z.string().min(10).max(72),
      display_name: displayName,
      mate,
    })
    .safeParse({
      email: text(form, "email").trim(),
      password: text(form, "password"),
      display_name: text(form, "display_name"),
      mate: text(form, "mate"),
    });
  if (!input.success)
    return { error: "表示名は40文字まで、パスワードは10〜72文字で入れてください。具材も1人選んでください" };
  const { email, password, display_name, mate: chosen } = input.data;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name } },
  });
  if (error || !data.session)
    return fail(
      "sign-up",
      error ?? "セッションがない(確認メールが有効になっている可能性)",
      error?.status === 429
        ? BUSY
        : "登録できませんでした。すでに登録したことがある場合は、ログインをお試しください",
    );
  // 失敗しても登録はできている。具材はあとで変えられるので、記録だけ残す
  const { error: mateError } = await supabase
    .from("profiles")
    .update({ mate: chosen })
    .eq("id", data.session.user.id);
  if (mateError) fail("sign-up mate", mateError, "");
  redirect(safeNext(text(form, "next")));
}

export async function logout() {
  await (await createClient()).auth.signOut({ scope: "local" });
  redirect("/");
}
