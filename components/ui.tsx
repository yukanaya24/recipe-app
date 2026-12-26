import Link from "next/link";
import { MateImage } from "@/components/mate";
import type { Color, Mate } from "@/lib/mates";

const BUTTON = "mochi inline-flex items-center justify-center rounded-pill font-display disabled:opacity-60";
/** ボタンの見た目。リンクにもボタンにも付ける。主ボタンは1画面に1つ */
export const button = {
  main: `${BUTTON} min-h-[52px] bg-ichigo px-6 text-[17px] active:bg-ichigo-press`,
  sub: `${BUTTON} min-h-[52px] bg-budou px-5 text-[17px]`,
  subSmall: `${BUTTON} min-h-[46px] bg-budou px-5 text-[15px]`,
  white: `${BUTTON} min-h-11 flex-none bg-white px-[18px] text-[15px]`,
  /** 面のない文字だけのボタン */
  text: "inline-flex min-h-11 items-center font-display text-[15px]",
  danger: "inline-flex min-h-11 items-center font-display text-[15px] text-berry",
};
export const field =
  "box-border min-h-[52px] w-full rounded-field bg-milk px-[18px] font-display text-[18px] placeholder:font-body placeholder:text-[16px]";
/** メールやパスワードなど、本文の書体で見せる入力欄 */
export const plainField = "box-border min-h-[52px] w-full rounded-field bg-milk px-[18px] text-[16px]";
export const label = "flex w-full flex-col gap-1.5 text-[14px] text-azuki-soft";
/** PCでは広く、スマホでは20pxの余白 */
export const wrap = "mx-auto w-full max-w-[520px] px-5 lg:max-w-[1280px] lg:px-16";
/** 入力画面。PCでも640pxまで */
export const narrow = "mx-auto w-full max-w-[640px] px-5";

const CUTS = [
  "cut-maru",
  "cut-kaku",
  "cut-yama",
  "cut-shizuku",
  "cut-kaku",
  "cut-maru",
  "cut-shizuku",
  "cut-yama",
];
/** 一覧の型抜き。2列でも4列でも、となり同士が同じ形にならない順番 */
export const cutFor = (index: number) => CUTS[index % CUTS.length] ?? "cut-maru";

const FLOWER =
  "M50 9A14.19 14.19 0 0 1 74.1 16.8A14.19 14.19 0 0 1 89 37.3A14.19 14.19 0 0 1 89 62.7A14.19 14.19 0 0 1 74.1 83.2A14.19 14.19 0 0 1 50 91A14.19 14.19 0 0 1 25.9 83.2A14.19 14.19 0 0 1 11 62.7A14.19 14.19 0 0 1 11 37.3A14.19 14.19 0 0 1 25.9 16.8A14.19 14.19 0 0 1 50 9Z";
export function Flower({ color, size }: { color: Color | "ichigo"; size: number }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" width={size} height={size} className="absolute inset-0">
      <path d={FLOWER} style={{ fill: `var(--color-${color})` }} />
    </svg>
  );
}

const STEP_COLORS: Color[] = ["momo", "tamago", "melon", "soda", "budou", "anzu"];
export function StepNumber({ index }: { index: number }) {
  return (
    <span className="relative grid size-12 flex-none place-items-center">
      <Flower color={STEP_COLORS[index % 6] ?? "momo"} size={48} />
      <span className="relative font-display text-[22px] leading-none">{index + 1}</span>
    </span>
  );
}

/** 一覧へ戻るときは、すぐ開けるように中身まで先に読んでおく */
const isList = (href: string) => href === "/recipes" || href === "/groups";

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      prefetch={isList(href) || undefined}
      className="inline-flex min-h-12 items-center gap-1.5 font-display text-[16px]"
    >
      <svg aria-hidden="true" width="11" height="18" viewBox="0 0 11 18" fill="none">
        <path
          d="M9 2L2 9l7 7"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {children}
    </Link>
  );
}

/** 空の画面、エラー、見つからないとき。具材が1人立って、次の一手を1つ示す */
export function Empty({ mate, title, children }: { mate: Mate; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 py-12 [&_p]:text-balance text-center">
      <MateImage mate={mate} size={130} lazy />
      <h2 className="text-[23px]">{title}</h2>
      {children}
    </div>
  );
}
