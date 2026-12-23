import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { JoinButton } from "@/components/join-button";
import { colorClass, Frill, MateImage } from "@/components/mate";
import { button } from "@/components/ui";
import { inviteToken } from "@/lib/input";
import type { Color, Mate } from "@/lib/mates";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "グループへの招待", robots: { index: false, follow: false } };

// loading.tsx は置かない。外からリンクで直接開く画面なので、先に出す骨組みを使う場面がない

const PARADE: Mate[][] = [
  ["lemon", "sakana", "pudding", "ninjin", "onigiri", "tomato", "ebi", "jagaimo", "negi"],
  ["shiitake", "niku", "corn", "tamago", "nasu", "pan", "ichigo", "broccoli", "tamanegi"],
];

function Frame({ color, children }: { color: Color; children: ReactNode }) {
  return (
    <main className={`flex min-h-dvh flex-col ${colorClass(color)}`}>
      <div aria-hidden className="flex flex-1 flex-col justify-center gap-7 overflow-hidden py-8">
        {PARADE.map((row, i) => (
          <div key={row[0]} className={`flex justify-center ${i ? "translate-x-16" : ""}`}>
            {row.map((m) => (
              <MateImage key={m} mate={m} size={150} walking className="-mx-3" />
            ))}
          </div>
        ))}
      </div>
      <Frill color="white" up />
      <div className="bg-white px-6 pt-[26px] pb-11">
        <div className="mx-auto flex max-w-sm flex-col items-center gap-3.5 text-center">{children}</div>
      </div>
    </main>
  );
}

type Invite = { group_id: string; group_name: string; color: Color };

export default async function InvitePage({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  // 未ログインの人には、招待が有効かどうかもグループ名も出さない
  if (!(await getUserId())) {
    const next = encodeURIComponent(`/invite/${token}`);
    return (
      <Frame color="budou">
        <h1 className="text-[29px]">招待されています</h1>
        <p className="text-[15px] text-azuki-soft">
          登録かログインをすると、グループの名前を確かめて参加できます。
        </p>
        <Link href={`/auth/sign-up?next=${next}`} className={`${button.main} min-h-14! w-full`}>
          登録する
        </Link>
        <Link href={`/auth/login?next=${next}`} className={`${button.sub} min-h-14! w-full`}>
          ログイン
        </Link>
      </Frame>
    );
  }

  const supabase = await createClient();
  const { data, error } = inviteToken.safeParse(token).success
    ? await supabase.rpc("get_invite", { p_token: token }).maybeSingle()
    : { data: null, error: null };
  if (error) throw new Error(`invite: ${error.message}`);
  const invite = data as Invite | null;
  if (!invite)
    return (
      <Frame color="budou">
        <h1 className="text-[29px]">この招待は使えません</h1>
        <p className="text-[15px] text-azuki-soft">
          期限が切れたか、リンクが途中で切れています。グループのオーナーに、新しいリンクを頼んでください。
        </p>
        <Link href="/recipes" className={`${button.sub} min-h-14! w-full`}>
          自分のレシピへ
        </Link>
      </Frame>
    );

  // 自分が入っているグループだけが読めるので、読めたら参加済み
  const { data: already } = await supabase
    .from("groups")
    .select("id")
    .eq("id", invite.group_id)
    .maybeSingle();
  if (already) redirect(`/groups/${invite.group_id}`);
  return (
    <Frame color={invite.color}>
      <p>グループに招待されています</p>
      <h1 className="text-[35px] [overflow-wrap:anywhere]">{invite.group_name}</h1>
      <p className="text-balance text-[15px] text-azuki-soft leading-[1.75]">
        参加すると、みんなが共有したレシピを見られます。あなたのレシピは、共有するまでだれにも見えません。
      </p>
      <JoinButton token={token} />
    </Frame>
  );
}
