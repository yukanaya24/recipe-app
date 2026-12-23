import Link from "next/link";
import { redirect } from "next/navigation";
import { Frill, MateImage } from "@/components/mate";
import type { Mate } from "@/lib/mates";
import { getUserId } from "@/lib/supabase/server";

const PARADE: Mate[][] = [
  ["pudding", "sakana", "lemon", "ninjin", "onigiri", "tomato", "ebi", "jagaimo", "negi"],
  ["shiitake", "niku", "corn", "tamago", "nasu", "pan", "ichigo", "broccoli", "tamanegi"],
];

export default async function Home() {
  if (await getUserId()) redirect("/recipes");
  return (
    <main className="flex min-h-dvh flex-col bg-tamago">
      <div aria-hidden className="flex flex-1 flex-col justify-center gap-7 overflow-hidden py-10">
        {PARADE.map((row, i) => (
          <div key={row[0]} className={`flex justify-center ${i ? "translate-x-16" : ""}`}>
            {row.map((m) => (
              <MateImage key={m} mate={m} size={150} walking className="-mx-3" />
            ))}
          </div>
        ))}
      </div>
      <Frill color="white" up />
      <div className="bg-white px-6 pt-6 pb-12 text-center">
        <h1 className="text-[2.5rem]">おすそわけ</h1>
        <p className="mt-2">
          家のレシピを、<span className="inline-block">見せたい人にだけ。</span>
        </p>
        <div className="mx-auto mt-6 flex max-w-sm flex-col gap-3 font-display text-[1.125rem]">
          <Link
            href="/auth/sign-up"
            className="mochi flex min-h-14 items-center justify-center rounded-pill bg-ichigo active:bg-ichigo-press"
          >
            はじめる
          </Link>
          <Link
            href="/auth/login"
            className="mochi flex min-h-14 items-center justify-center rounded-pill bg-budou"
          >
            ログイン
          </Link>
        </div>
      </div>
    </main>
  );
}
