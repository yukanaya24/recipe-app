import Link from "next/link";
import { button, Empty } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="px-5">
      <Empty mate="nasu" title="見つかりませんでした">
        <p>削除されたか、見る権限がないページです</p>
        <Link href="/" className={button.sub}>
          はじめの画面へ
        </Link>
      </Empty>
    </main>
  );
}
