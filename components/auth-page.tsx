import Link from "next/link";
import type { ReactNode } from "react";
import { colorClass, Frill, MateGroup } from "@/components/mate";
import { narrow } from "@/components/ui";
import type { Color, Mate } from "@/lib/mates";

/** ログインと登録の共通の枠 */
export function AuthPage({
  title,
  color,
  mates,
  children,
}: {
  title: string;
  color: Color;
  mates: Mate[];
  children: ReactNode;
}) {
  return (
    <main className="pb-12">
      <header className={colorClass(color)}>
        <div className="mx-auto flex max-w-[640px] flex-col px-5 pt-3">
          <Link href="/" className="inline-flex min-h-12 items-center self-start font-display text-[16px]">
            おすそわけ
          </Link>
          <span className="-mb-[3px] flex justify-center">
            <MateGroup mates={mates} size={118} />
          </span>
        </div>
      </header>
      <Frill color={color} />
      <div className={`${narrow} flex flex-col gap-6 pt-6`}>
        <h1 className="text-[29px]">{title}</h1>
        {children}
      </div>
    </main>
  );
}
