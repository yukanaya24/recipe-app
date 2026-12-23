import type { Metadata } from "next";
import Link from "next/link";
import { RecipeForm } from "@/components/recipe-form";
import { button, narrow } from "@/components/ui";

export const metadata: Metadata = { title: "レシピを追加" };

export default function NewRecipePage() {
  return (
    <main>
      <div className="bg-anzu">
        <div className={`${narrow} flex flex-col items-start gap-3 pt-3 pb-3`}>
          <Link href="/recipes" className={button.text}>
            やめる
          </Link>
          <h1 className="text-[29px]">レシピを追加</h1>
        </div>
      </div>
      <RecipeForm />
    </main>
  );
}
