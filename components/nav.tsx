import Link from "next/link";
import { Flower } from "@/components/ui";

const TAB =
  "mochi flex min-h-12 w-[118px] items-center justify-center rounded-pill font-display text-[16px] aria-[current=page]:bg-tamago";

/** スマホでは下、PCでは上に出るメニュー。2つの一覧は、すぐ開けるように中身まで先に読んでおく */
export function Nav({ current }: { current?: "recipes" | "groups" }) {
  return (
    <nav
      aria-label="メニュー"
      className="fixed inset-x-0 bottom-0 z-10 bg-white pt-2.5 pb-[max(24px,env(safe-area-inset-bottom))] lg:static lg:py-3"
    >
      <div className="mx-auto flex max-w-[520px] items-center justify-between px-5 lg:max-w-[1280px] lg:justify-start lg:gap-4 lg:px-16">
        <Link
          href="/recipes"
          prefetch={true}
          aria-current={current === "recipes" ? "page" : undefined}
          className={TAB}
        >
          レシピ
        </Link>
        <Link
          href="/recipes/new"
          className="mochi relative -my-[22px] grid size-[92px] -translate-y-3 place-items-center lg:order-last lg:my-0 lg:ml-auto lg:translate-y-0"
        >
          <Flower color="ichigo" size={92} />
          <span className="relative font-display text-[17px]">追加</span>
        </Link>
        <Link
          href="/groups"
          prefetch={true}
          aria-current={current === "groups" ? "page" : undefined}
          className={TAB}
        >
          グループ
        </Link>
      </div>
    </nav>
  );
}
