import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { RecipeView } from "@/components/recipe-view";
import type { Recipe } from "@/lib/recipes";
import { createClient } from "@/lib/supabase/server";

// ここには loading.tsx を置かない。置くと先に200を返してしまい、無効なリンクが404にならない

const getShared = cache(async (token: string) => {
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const { data, error } = await (await createClient())
    .rpc("get_shared_recipe", { p_token: token })
    .maybeSingle();
  if (error) throw new Error(`shared recipe: ${error.message}`);
  return data as Recipe | null;
});

export async function generateMetadata({ params }: PageProps<"/r/[token]">): Promise<Metadata> {
  const recipe = await getShared((await params).token);
  return { title: recipe?.title ?? "見つかりません", robots: { index: false, follow: false } };
}

export default async function SharedRecipePage({ params }: PageProps<"/r/[token]">) {
  const { token } = await params;
  const recipe = await getShared(token);
  if (!recipe) notFound();
  return (
    <RecipeView
      recipe={recipe}
      photo={recipe.image_path && `/r/${token}/photo`}
      top={
        <Link href="/" className="inline-flex min-h-12 items-center font-display text-[16px] lg:text-[20px]">
          おすそわけ
        </Link>
      }
    />
  );
}
