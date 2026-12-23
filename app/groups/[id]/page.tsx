import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Face } from "@/components/face";
import { ForgetQuery } from "@/components/forget-query";
import { DeleteGroup, EditGroup, InviteButton, LeaveGroup, RemoveMember } from "@/components/group-forms";
import { colorClass, Frill, MateImage } from "@/components/mate";
import { Nav } from "@/components/nav";
import { Pager } from "@/components/pager";
import { SearchBox } from "@/components/search-box";
import { Empty, wrap } from "@/components/ui";
import { dayLabel, likePatterns } from "@/lib/format";
import { id as idInput } from "@/lib/input";
import type { Color, Mate } from "@/lib/mates";
import { one, PAGE_SIZE, pageNumber, type RecipeCard } from "@/lib/recipes";
import { createClient, getUserId } from "@/lib/supabase/server";

type Person = { display_name: string; mate: Mate };
type Group = {
  name: string;
  mate: Mate;
  color: Color;
  group_members: { user_id: string; role: "owner" | "member"; joined_at: string; profiles: Person | null }[];
};
type SharedRow = { shared_at: string; recipes: RecipeCard & { profiles: Person | null } };

const getGroup = cache(async (id: string) => {
  if (!idInput.safeParse(id).success || !(await getUserId())) return null;
  const { data, error } = await (await createClient())
    .from("groups")
    .select("name, mate, color, group_members(user_id, role, joined_at, profiles(display_name, mate))")
    .eq("id", id)
    .order("joined_at", { referencedTable: "group_members" })
    .maybeSingle()
    .overrideTypes<Group, { merge: false }>();
  if (error) throw new Error(`group: ${error.message}`);
  return data;
});

export async function generateMetadata({ params }: PageProps<"/groups/[id]">): Promise<Metadata> {
  return { title: (await getGroup((await params).id))?.name ?? "見つかりません" };
}

async function getShared(id: string, q: string, page: number) {
  if (!idInput.safeParse(id).success) return [];
  let query = (await createClient())
    .from("recipe_groups")
    .select("shared_at, recipes!inner(id, title, image_path, mates, color, profiles(display_name, mate))")
    .eq("group_id", id);
  for (const pattern of likePatterns(q)) query = query.ilike("recipes.search_text", pattern);
  const from = (page - 1) * PAGE_SIZE;
  const { data, error } = await query
    .order("shared_at", { ascending: false })
    .order("recipe_id")
    .range(from, from + PAGE_SIZE)
    .overrideTypes<SharedRow[], { merge: false }>();
  if (error) throw new Error(`shared: ${error.message}`);
  return data;
}

export default async function GroupPage({ params, searchParams }: PageProps<"/groups/[id]">) {
  const [{ id }, query, userId] = await Promise.all([params, searchParams, getUserId()]);
  const q = one(query.q).trim();
  const page = pageNumber(query.page);
  const [group, shared] = await Promise.all([getGroup(id), getShared(id, q, page)]);
  if (!group || !userId) notFound();

  const members = group.group_members.map((m) => ({
    id: m.user_id,
    owner: m.role === "owner",
    name: m.profiles?.display_name ?? "ななし",
    mate: m.profiles?.mate ?? ("onigiri" as Mate),
  }));
  const owner = members.some((m) => m.owner && m.id === userId);
  const joined = one(query.joined) === "1";

  return (
    <>
      <Nav current="groups" />
      {joined && <ForgetQuery name="joined" />}
      <main className="pb-32 lg:pb-16">
        <div className={colorClass(group.color)}>
          <div className={`${wrap} flex items-center justify-between gap-3 pt-7 pb-[26px]`}>
            <h1 className="min-w-0 text-[29px] [overflow-wrap:anywhere]">{group.name}</h1>
            {owner && <InviteButton groupId={id} />}
          </div>
        </div>
        {/* 具材は色の面に、名前はフリルの下に。人数が多いときは一緒に横へ動く */}
        <div className="relative">
          <div className={`absolute inset-x-0 top-0 h-[78px] ${colorClass(group.color)}`} />
          <div className="absolute inset-x-0 top-[78px]">
            <Frill color={group.color} />
          </div>
          <ul
            aria-label="メンバー"
            className={`${wrap} relative flex overflow-x-auto overflow-y-hidden ${members.length === 5 ? "justify-between lg:justify-start" : ""} lg:gap-6`}
          >
            {members.map((m) => (
              <li key={m.id} className="flex w-[70px] flex-none flex-col items-center">
                <span className={joined && m.id === userId ? "hop" : undefined}>
                  <MateImage mate={m.mate} size={74} walking />
                </span>
                <span className="mt-3.5 w-full truncate text-center text-[12px] leading-[1.4] tracking-[-.04em]">
                  {m.name}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className={`${wrap} flex flex-col gap-10 pt-7`}>
          <section aria-label="共有されたレシピ" className="flex flex-col gap-6">
            {(shared.length > 0 || q || page > 1) && (
              <div className="rounded-pill [&_form]:bg-milk">
                <SearchBox defaultValue={q} label="このグループのレシピをさがす" />
              </div>
            )}
            {shared.length === 0 &&
              (q || page > 1 ? (
                <Empty mate="nasu" title="見つかりませんでした">
                  <p>ほかの料理名や材料でさがしてみてください</p>
                </Empty>
              ) : (
                <Empty mate={group.mate} title="まだレシピがありません">
                  <p>自分のレシピを開いて「共有する」を押すと、ここに並びます</p>
                </Empty>
              ))}
            <ul className="grid gap-5 lg:grid-cols-2 lg:gap-x-16">
              {shared.slice(0, PAGE_SIZE).map(({ recipes: r, shared_at }, i) => (
                <li key={r.id}>
                  <Link href={`/recipes/${r.id}?g=${id}`} className="flex items-center gap-4">
                    <Face recipe={r} index={i} size="row" eager={i < 2} />
                    <span className="flex min-w-0 flex-col gap-1">
                      <span className="font-display text-[18px] leading-[1.4] [overflow-wrap:anywhere]">
                        {r.title}
                      </span>
                      <span className="flex items-center gap-1.5 text-[14px] text-azuki-soft">
                        {r.profiles && <MateImage mate={r.profiles.mate} size={24} />}
                        <span className="min-w-0 [overflow-wrap:anywhere]">
                          {r.profiles?.display_name ?? "メンバー"}が{dayLabel(shared_at)}
                        </span>
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Pager path={`/groups/${id}`} q={q} page={page} more={shared.length > PAGE_SIZE} />
          </section>

          <section className="flex max-w-[640px] flex-col gap-3">
            <h2 className="text-[23px]">メンバー</h2>
            <ul>
              {members.map((m) => (
                <li key={m.id} className="flex min-h-14 items-center gap-3 border-line border-b-2 py-1.5">
                  <MateImage mate={m.mate} size={36} />
                  <span className="min-w-0 flex-1 text-[17px] [overflow-wrap:anywhere]">{m.name}</span>
                  {m.owner && <span className="flex-none text-[13px] text-azuki-soft">オーナー</span>}
                  {owner && !m.owner && <RemoveMember groupId={id} userId={m.id} name={m.name} />}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              {owner ? (
                <>
                  <EditGroup id={id} look={{ name: group.name, mate: group.mate, color: group.color }} />
                  <DeleteGroup groupId={id} name={group.name} />
                </>
              ) : (
                <LeaveGroup groupId={id} userId={userId} />
              )}
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
