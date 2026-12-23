import type { Color, Mate } from "@/lib/mates";

export type Ingredient = { name: string; amount: string };
export type Recipe = {
  title: string;
  description: string;
  servings: number | null;
  cook_minutes: number | null;
  ingredients: Ingredient[];
  steps: string[];
  source_url: string | null;
  image_path: string | null;
  mates: Mate[];
  color: Color;
};
/** 一覧の1件に必要な列だけ */
export type RecipeCard = Pick<Recipe, "title" | "image_path" | "mates" | "color"> & { id: string };
export type Visibility = { groups: string[]; link: boolean };

export const RECIPE_COLUMNS =
  "title, description, servings, cook_minutes, ingredients, steps, source_url, image_path, mates, color";
export const PAGE_SIZE = 20;

/** ?page= の値。おかしな値は1ページ目 */
export const pageNumber = (value: unknown): number => {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 1000 ? n : 1;
};
/** searchParams の値を、必ず1つの文字列にする */
export const one = (value: string | string[] | undefined): string =>
  (Array.isArray(value) ? value[0] : value) ?? "";

/** 誰に見えるか */
export const groupLabel = (groups: string[]): string | null =>
  groups.length === 0
    ? null
    : groups.length === 1
      ? `${groups[0]}に共有`
      : `${groups.length}つのグループに共有`;
