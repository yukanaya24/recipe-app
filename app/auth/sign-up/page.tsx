import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signUp } from "@/app/auth/actions";
import { AuthForm } from "@/components/auth-form";
import { AuthPage } from "@/components/auth-page";
import { one } from "@/lib/recipes";
import { safeNext } from "@/lib/safe-next";
import { getUserId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "登録する" };

export default async function SignUpPage({ searchParams }: PageProps<"/auth/sign-up">) {
  const next = safeNext(one((await searchParams).next));
  if (await getUserId()) redirect(next);
  return (
    <AuthPage title="登録する" color="melon" mates={["tomato", "ninjin", "corn"]}>
      <AuthForm action={signUp} next={next} signUp />
      <p>
        登録がすんでいる方は{" "}
        <Link
          href={`/auth/login?next=${encodeURIComponent(next)}`}
          className="inline-flex min-h-11 items-center underline underline-offset-4"
        >
          ログイン
        </Link>
      </p>
    </AuthPage>
  );
}
