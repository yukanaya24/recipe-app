"use client";
import { useState } from "react";
import { button } from "@/components/ui";

/** リンクとコピーボタン。開いたあとにだけ表示する(location を使うため) */
export function CopyLink({ path }: { path: string }) {
  const [state, setState] = useState<"" | "ok" | "ng">("");
  const url = `${location.origin}${path}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setState("ok");
    } catch {
      setState("ng");
    }
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2.5">
        <input
          readOnly
          aria-label="リンク"
          value={url.replace(/^https?:\/\//, "")}
          onFocus={(e) => e.target.select()}
          className="h-[52px] min-w-0 flex-1 text-ellipsis rounded-pill bg-white px-4 text-[14px]"
        />
        <button type="button" onClick={copy} className={`${button.main} flex-none px-5!`}>
          コピー
        </button>
      </div>
      <p role="status" className="text-[14px] empty:hidden">
        {state === "ok" && "コピーしました"}
        {state === "ng" && "コピーできませんでした。リンクを長押しして選んでください"}
      </p>
    </div>
  );
}
