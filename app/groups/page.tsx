import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { NewGroup } from "@/components/group-forms";
import { ListHeader } from "@/components/list-header";
import { colorClass, MateImage } from "@/components/mate";
import { Nav } from "@/components/nav";
import { cutFor, Empty, wrap } from "@/components/ui";
import type { Color, Mate } from "@/lib/mates";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "グループ" };

type Row = { id: string; name: string; mate: Mate; color: Color; group_members: { count: number }[] };

export default async function GroupsPage() {
  const userId = await getUserId();
  if (!userId) redirect("/auth/login");
  const supabase = await createClient();
  const [groups, me] = await Promise.all([
    supabase
      .from("groups")
      .select("id, name, mate, color, group_members(count)")
      .order("created_at")
      .overrideTypes<Row[], { merge: false }>(),
    supabase.from("profiles").select("display_name, mate").eq("id", userId).maybeSingle(),
  ]);
  if (groups.error) throw new Error(`groups: ${groups.error.message}`);
  return (
    <>
      <Nav current="groups" />
      <main className="pb-32 lg:pb-16">
        <ListHeader
          title="グループ"
          color="melon"
          me={me.data as { display_name: string; mate: Mate } | null}
        />
        <div className={`${wrap} flex flex-col gap-8 pt-7`}>
          {groups.data.length === 0 ? (
            <Empty mate="pan" title="見せたい人と、グループをつくろう">
              <p>共有したレシピは、グループの人にだけ見えます</p>
            </Empty>
          ) : (
            <ul className="grid gap-5 lg:grid-cols-2 lg:gap-x-16">
              {groups.data.map((g, i) => (
                <li key={g.id}>
                  <Link href={`/groups/${g.id}`} className="flex items-center gap-4">
                    <span
                      className={`mochi flex size-[84px] flex-none items-end justify-center pb-[5px] ${colorClass(g.color)} ${cutFor(i)}`}
                    >
                      <MateImage mate={g.mate} size={60} />
                    </span>
                    <span className="flex min-w-0 flex-col gap-1">
                      <span className="font-display text-[18px] leading-[1.4] [overflow-wrap:anywhere]">
                        {g.name}
                      </span>
                      <span className="text-[14px] text-azuki-soft">{g.group_members[0]?.count ?? 0}人</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <NewGroup />
        </div>
      </main>
    </>
  );
}
