"use client";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { setGroupShare, setPublicLink } from "@/app/recipes/actions";
import { CopyLink } from "@/components/copy-link";
import { colorClass, MateImage } from "@/components/mate";
import { Sheet } from "@/components/sheet";
import { Switch } from "@/components/switch";
import { button } from "@/components/ui";
import type { Color, Mate } from "@/lib/mates";

export type ShareGroup = { id: string; name: string; mate: Mate; color: Color; members: number };
type Props = { recipeId: string; groups: ShareGroup[]; shared: string[]; token: string | null };
const LINK = "link";
const RETRY = "変更できませんでした。電波を確認して、もう一度お試しください";

export function ShareButton({ recipeId, groups, shared, token }: Props) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  /** 共有できた瞬間に1回だけ跳ねるグループ */
  const [hop, setHop] = useState<string>();
  const [, start] = useTransition();
  // 先に画面へ反映する。失敗したら、サーバーの値に自動で戻る
  const [on, setOn] = useOptimistic(
    [...shared, ...(token ? [LINK] : [])],
    (now: string[], change: { key: string; on: boolean }) =>
      change.on ? [...now, change.key] : now.filter((k) => k !== change.key),
  );
  function toggle(key: string, next: boolean) {
    setError(undefined);
    setHop(undefined);
    start(async () => {
      setOn({ key, on: next });
      const result = await (key === LINK
        ? setPublicLink(recipeId, next)
        : setGroupShare(recipeId, key, next)
      ).catch(() => ({ error: RETRY }));
      start(() => {
        setError(result.error);
        if (next && !result.error) setHop(key);
      });
    });
  }
  const linkOn = on.includes(LINK);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${button.main} flex-none`}>
        共有する
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="だれに見せる？">
        {error && (
          <p role="alert" className="text-[15px] text-berry">
            {error}
          </p>
        )}
        {groups.length === 0 && (
          <p>
            グループをつくると、家族や友人にだけ見せられます。
            <Link href="/groups" className="inline-flex min-h-11 items-center underline underline-offset-4">
              グループをつくる
            </Link>
          </p>
        )}
        <ul>
          {groups.map((g) => (
            <li key={g.id} className="flex min-h-[76px] items-center gap-3.5">
              <span
                className={`cut-maru flex size-[62px] flex-none items-center justify-center ${colorClass(g.color)}`}
              >
                <span className={hop === g.id ? "hop" : undefined}>
                  <MateImage mate={g.mate} size={50} />
                </span>
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-display text-[18px] leading-[1.4] [overflow-wrap:anywhere]">
                  {g.name}
                </span>
                <span className="text-[13px] text-azuki-soft">{g.members}人</span>
              </span>
              <Switch
                label={`${g.name}に共有`}
                checked={on.includes(g.id)}
                onChange={(next) => toggle(g.id, next)}
              />
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-3.5 rounded-panel bg-momo p-[18px]">
          <div className="flex items-center gap-3">
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="font-display text-[18px] leading-[1.4]">
                {linkOn ? "リンクで公開中" : "リンクで公開"}
              </span>
              <span className="text-balance text-[13px] leading-[1.6]">
                {linkOn
                  ? "知っている人は、だれでも見られます"
                  : "オンにすると、リンクを知っている人が見られます"}
              </span>
            </span>
            <Switch label="リンクで公開" checked={linkOn} onChange={(next) => toggle(LINK, next)} />
          </div>
          {linkOn &&
            (token ? <CopyLink path={`/r/${token}`} /> : <p className="h-[52px]">リンクを用意しています</p>)}
        </div>
      </Sheet>
    </>
  );
}
