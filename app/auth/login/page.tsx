import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { login } from "@/app/auth/actions";
import { AuthForm } from "@/components/auth-form";
import { AuthPage } from "@/components/auth-page";
import { one } from "@/lib/recipes";
import { safeNext } from "@/lib/safe-next";
import { getUserId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "ログイン" };

export default async function LoginPage({ searchParams }: PageProps<"/auth/login">) {
  const next = safeNext(one((await searchParams).next));
  if (await getUserId()) redirect(next);
  return (
    <AuthPage title="ログイン" color="soda" mates={["onigiri", "tamago", "sakana"]}>
      <AuthForm action={login} next={next} />
      <p>
        はじめての方は{" "}
        <Link
          href={`/auth/sign-up?next=${encodeURIComponent(next)}`}
          className="inline-flex min-h-11 items-center underline underline-offset-4"
        >
          登録する
        </Link>
      </p>
    </AuthPage>
  );
}
