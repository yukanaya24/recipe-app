import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { colorClass, Frill } from "@/components/mate";
import { RecipeForm } from "@/components/recipe-form";
import { button, narrow } from "@/components/ui";
import { id as idInput } from "@/lib/input";
import { RECIPE_COLUMNS, type Recipe } from "@/lib/recipes";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "レシピを編集" };

export default async function EditRecipePage({ params }: PageProps<"/recipes/[id]/edit">) {
  const [{ id }, userId] = await Promise.all([params, getUserId()]);
  if (!userId || !idInput.safeParse(id).success) notFound();
  const { data: recipe, error } = await (await createClient())
    .from("recipes")
    .select(RECIPE_COLUMNS)
    .eq("id", id)
    .eq("owner_id", userId)
    .maybeSingle()
    .overrideTypes<Recipe, { merge: false }>();
  if (error) throw new Error(`recipe: ${error.message}`);
  if (!recipe) notFound();
  return (
    <main>
      <div className={colorClass(recipe.color)}>
        <div className={`${narrow} flex flex-col items-start gap-3 pt-3 pb-5`}>
          <Link href={`/recipes/${id}`} className={button.text}>
            やめる
          </Link>
          <h1 className="text-[29px]">レシピを編集</h1>
        </div>
      </div>
      <Frill color={recipe.color} />
      <RecipeForm id={id} recipe={recipe} />
    </main>
  );
}
