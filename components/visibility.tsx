import { groupLabel, type Visibility } from "@/lib/recipes";

/** 誰に見えるか。必ず文字で書く */
export function VisibilityText({ groups, link }: Visibility) {
  const shared = groupLabel(groups);
  return (
    <span className="flex flex-col text-[13px] text-azuki-soft leading-[1.5] [overflow-wrap:anywhere]">
      {shared && <span>{shared}</span>}
      {link && <span className="text-berry">リンクで公開中</span>}
      {!shared && !link && <span>自分だけ</span>}
    </span>
  );
}
