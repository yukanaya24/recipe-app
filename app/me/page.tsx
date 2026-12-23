import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { logout } from "@/app/auth/actions";
import { Frill } from "@/components/mate";
import { Nav } from "@/components/nav";
import { ProfileForm } from "@/components/profile-form";
import { BackLink, button, narrow } from "@/components/ui";
import type { Mate } from "@/lib/mates";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "わたしの設定" };

export default async function MePage() {
  const userId = await getUserId();
  if (!userId) redirect("/auth/login");
  const { data, error } = await (await createClient())
    .from("profiles")
    .select("display_name, mate")
    .eq("id", userId)
    .single();
  if (error) throw new Error(`profile: ${error.message}`);
  return (
    <>
      <Nav />
      <main className="pb-32 lg:pb-16">
        <header className="bg-soda">
          <div className={`${narrow} flex flex-col items-start gap-3 pt-3 pb-5`}>
            <BackLink href="/recipes">一覧</BackLink>
            <h1 className="text-[29px]">わたしの設定</h1>
          </div>
        </header>
        <Frill color="soda" />
        <div className={`${narrow} flex flex-col gap-8 pt-6`}>
          <ProfileForm name={data.display_name as string} mate={data.mate as Mate} />
          <form action={logout}>
            <button type="submit" className={button.sub}>
              ログアウト
            </button>
          </form>
        </div>
      </main>
    </>
  );
}
