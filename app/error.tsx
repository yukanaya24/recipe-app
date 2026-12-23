"use client";
import { button, Empty } from "@/components/ui";

export default function ErrorPage() {
  return (
    <main className="px-5">
      <Empty mate="tamanegi" title="表示できませんでした">
        <p>時間をおいて、もう一度お試しください</p>
        <button type="button" onClick={() => location.reload()} className={button.sub}>
          もう一度読み込む
        </button>
      </Empty>
    </main>
  );
}
