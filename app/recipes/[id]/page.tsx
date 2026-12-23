import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { DeleteRecipe } from "@/components/delete-recipe";
import { ForgetQuery } from "@/components/forget-query";
import { RecipeView } from "@/components/recipe-view";
import { ShareButton, type ShareGroup } from "@/components/share-sheet";
import { BackLink, button } from "@/components/ui";
import { VisibilityText } from "@/components/visibility";
import { id as idInput } from "@/lib/input";
import { photoUrl } from "@/lib/photo";
import { one, RECIPE_COLUMNS, type Recipe } from "@/lib/recipes";
import { createClient, getUserId } from "@/lib/supabase/server";

type Row = Recipe & {
  owner_id: string;
  profiles: { display_name: string } | null;
  recipe_groups: { group_id: string }[];
  recipe_share_links: { token: string } | null;
};

const getRecipe = cache(async (id: string) => {
  if (!idInput.safeParse(id).success || !(await getUserId())) return null;
  const { data, error } = await (await createClient())
    .from("recipes")
    .select(
      `owner_id, ${RECIPE_COLUMNS}, profiles(display_name), recipe_groups(group_id), recipe_share_links(token)`,
    )
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<Row, { merge: false }>();
  if (error) throw new Error(`recipe: ${error.message}`);
  return data;
});

export async function generateMetadata({ params }: PageProps<"/recipes/[id]">): Promise<Metadata> {
  const recipe = await getRecipe((await params).id);
  return { title: recipe?.title ?? "見つかりません" };
}

type GroupRow = Omit<ShareGroup, "members"> & { group_members: { count: number }[] };

export default async function RecipePage({ params, searchParams }: PageProps<"/recipes/[id]">) {
  const [{ id }, query, userId] = await Promise.all([params, searchParams, getUserId()]);
  const supabase = await createClient();
  const [recipe, groups] = await Promise.all([
    getRecipe(id),
    supabase
      .from("groups")
      .select("id, name, mate, color, group_members(count)")
      .order("created_at")
      .overrideTypes<GroupRow[], { merge: false }>(),
  ]);
  if (!recipe) notFound();
  if (groups.error) throw new Error(`groups: ${groups.error.message}`);

  const mine = recipe.owner_id === userId;
  const saved = one(query.saved) === "1";
  const fromGroup = groups.data.find((g) => g.id === one(query.g));
  const shared = recipe.recipe_groups.map((g) => g.group_id);
  const token = recipe.recipe_share_links?.token ?? null;

  return (
    <div className={mine ? "pb-24" : undefined}>
      {saved && <ForgetQuery name="saved" />}
      <RecipeView
        recipe={recipe}
        photo={recipe.image_path && photoUrl(recipe.image_path)}
        hop={saved}
        top={
          fromGroup ? (
            <BackLink href={`/groups/${fromGroup.id}`}>{fromGroup.name}</BackLink>
          ) : mine ? (
            <BackLink href="/recipes">一覧</BackLink>
          ) : (
            <BackLink href="/groups">グループ</BackLink>
          )
        }
      >
        {mine ? (
          <DeleteRecipe id={id} title={recipe.title} />
        ) : (
          <p className="text-[14px] text-azuki-soft lg:col-span-2">
            {recipe.profiles?.display_name ?? "メンバー"}のレシピ
          </p>
        )}
      </RecipeView>
      {mine && (
        <div className="fixed inset-x-0 bottom-0 z-10 border-line border-t-2 bg-white pt-3.5 pb-[max(26px,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-[520px] items-center gap-2.5 px-5 lg:max-w-[1280px] lg:px-16">
            <div className="min-w-0 flex-1">
              <VisibilityText
                groups={groups.data.filter((g) => shared.includes(g.id)).map((g) => g.name)}
                link={token !== null}
              />
            </div>
            <Link href={`/recipes/${id}/edit`} className={`${button.sub} flex-none`}>
              編集
            </Link>
            <ShareButton
              recipeId={id}
              groups={groups.data.map(({ group_members, ...g }) => ({
                ...g,
                members: group_members[0]?.count ?? 0,
              }))}
              shared={shared}
              token={token}
            />
          </div>
        </div>
      )}
    </div>
  );
}
