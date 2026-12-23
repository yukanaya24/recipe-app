import Link from "next/link";
import type { ReactNode } from "react";
import { colorClass, Frill, MateImage } from "@/components/mate";
import { wrap } from "@/components/ui";
import type { Color, Mate } from "@/lib/mates";

/** 一覧の上部。右の自分の具材から、自分の設定へ行ける */
export function ListHeader({
  title,
  color,
  me,
  children,
}: {
  title: string;
  color: Color;
  me?: { display_name: string; mate: Mate } | null;
  children?: ReactNode;
}) {
  return (
    <>
      <header className={colorClass(color)}>
        <div className={`${wrap} flex flex-col gap-3.5 pt-[18px] pb-[18px]`}>
          <div className="flex h-[82px] items-end justify-between gap-3">
            <h1 className="mb-1.5 whitespace-nowrap text-[29px]">{title}</h1>
            {me && (
              <Link
                href="/me"
                aria-label={`${me.display_name}の設定`}
                className="mochi flex min-w-[60px] max-w-[96px] flex-col items-center"
              >
                <MateImage mate={me.mate} size={54} />
                <span className="w-full truncate text-center text-[12px] leading-[1.6]">
                  {me.display_name}
                </span>
              </Link>
            )}
          </div>
          {children}
        </div>
      </header>
      <Frill color={color} />
    </>
  );
}
