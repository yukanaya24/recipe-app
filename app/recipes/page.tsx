import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Face } from "@/components/face";
import { ListHeader } from "@/components/list-header";
import { Nav } from "@/components/nav";
import { Pager } from "@/components/pager";
import { SearchBox } from "@/components/search-box";
import { button, Empty, wrap } from "@/components/ui";
import { VisibilityText } from "@/components/visibility";
import { likePatterns } from "@/lib/format";
import type { Mate } from "@/lib/mates";
import { one, PAGE_SIZE, pageNumber, type RecipeCard } from "@/lib/recipes";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "わたしのレシピ" };

type Row = RecipeCard & {
  recipe_groups: { groups: { name: string } | null }[];
  recipe_share_links: { recipe_id: string } | null;
};

export default async function RecipesPage({ searchParams }: PageProps<"/recipes">) {
  const userId = await getUserId();
  if (!userId) redirect("/auth/login");
  const params = await searchParams;
  const q = one(params.q).trim();
  const page = pageNumber(params.page);
  const supabase = await createClient();

  // RLSによりグループの分も読めるので、自分のものに絞る
  let query = supabase
    .from("recipes")
    .select("id, title, image_path, mates, color, recipe_groups(groups(name)), recipe_share_links(recipe_id)")
    .eq("owner_id", userId);
  for (const pattern of likePatterns(q)) query = query.ilike("search_text", pattern);
  const from = (page - 1) * PAGE_SIZE;
  const [list, me] = await Promise.all([
    // 次のページがあるか知るため、1件多く取る
    query
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + PAGE_SIZE)
      .overrideTypes<Row[], { merge: false }>(),
    supabase.from("profiles").select("display_name, mate").eq("id", userId).maybeSingle(),
  ]);
  if (list.error) throw new Error(`recipes: ${list.error.message}`);
  const recipes = list.data.slice(0, PAGE_SIZE);

  return (
    <>
      <Nav current="recipes" />
      <main className="pb-32 lg:pb-16">
        <ListHeader
          title="わたしのレシピ"
          color="tamago"
          me={me.data as { display_name: string; mate: Mate } | null}
        >
          <SearchBox defaultValue={q} label="自分のレシピをさがす" />
        </ListHeader>
        <div className={`${wrap} pt-[18px] lg:pt-10`}>
          {recipes.length === 0 &&
            (q || page > 1 ? (
              <Empty mate="nasu" title="見つかりませんでした">
                <p>ほかの料理名や材料でさがしてみてください</p>
              </Empty>
            ) : (
              <Empty mate="onigiri" title="最初のレシピを書こう">
                <Link href="/recipes/new" className={button.sub}>
                  追加
                </Link>
              </Empty>
            ))}
          {recipes.length > 0 && (
            <ul className="grid grid-cols-2 gap-6 pb-9 lg:grid-cols-4 lg:gap-8">
              {recipes.map((r, i) => (
                <li key={r.id} className="relative even:top-9">
                  <Link href={`/recipes/${r.id}`} className="flex flex-col gap-2.5">
                    <Face recipe={r} index={i} size="card" eager={i < 2} />
                    <span className="flex flex-col gap-[3px]">
                      <span className="font-display text-[16px] leading-[1.45] [overflow-wrap:anywhere] [word-break:auto-phrase]">
                        {r.title}
                      </span>
                      <VisibilityText
                        groups={r.recipe_groups.flatMap((g) => g.groups?.name ?? [])}
                        link={r.recipe_share_links !== null}
                      />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Pager path="/recipes" q={q} page={page} more={list.data.length > PAGE_SIZE} />
        </div>
      </main>
    </>
  );
}
