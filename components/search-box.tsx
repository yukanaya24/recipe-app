"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

/** 打つと少し待って絞り込む。検索語はURLに残るので、戻っても消えない */
export function SearchBox({ defaultValue, label }: { defaultValue: string; label: string }) {
  const router = useRouter();
  const path = usePathname();
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const input = useRef<HTMLInputElement>(null);
  /** この欄から最後に送った検索語 */
  const sent = useRef(defaultValue);
  useEffect(() => () => clearTimeout(timer.current), []);
  // メニューなど、この欄の外から検索が変わったときだけ、文字を合わせる
  useEffect(() => {
    if (timer.current || defaultValue === sent.current) return;
    sent.current = defaultValue;
    if (input.current) input.current.value = defaultValue;
  }, [defaultValue]);

  function search(value: string, wait: number) {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = undefined;
      const q = value.trim();
      sent.current = q;
      start(() => router.replace(q ? `${path}?q=${encodeURIComponent(q)}` : path, { scroll: false }));
    }, wait);
  }
  return (
    <search>
      <form
        action={path}
        onSubmit={(e) => {
          e.preventDefault();
          search(String(new FormData(e.currentTarget).get("q") ?? ""), 0);
        }}
        className="flex h-[50px] items-center gap-2.5 rounded-pill bg-white px-[18px] focus-within:outline-3 focus-within:outline-azuki"
      >
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" className="flex-none">
          <path
            d="M14.5 8.5a6 6 0 1 1-12 0a6 6 0 0 1 12 0ZM13.2 13.2l4.3 4.3"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
        <input
          ref={input}
          type="search"
          name="q"
          aria-label={label}
          aria-busy={pending}
          placeholder="料理名や材料でさがす"
          defaultValue={defaultValue}
          maxLength={100}
          enterKeyHint="search"
          // 変換の途中では検索しない
          onChange={(e) => (e.nativeEvent as InputEvent).isComposing || search(e.target.value, 300)}
          onCompositionEnd={(e) => search(e.currentTarget.value, 300)}
          className="h-11 min-w-0 flex-1 bg-transparent text-[16px] outline-0"
        />
      </form>
    </search>
  );
}
