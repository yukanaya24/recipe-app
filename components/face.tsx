import { colorClass, MateGroup } from "@/components/mate";
import { cutFor } from "@/components/ui";
import { photoUrl } from "@/lib/photo";
import type { RecipeCard } from "@/lib/recipes";

/** 一覧の型抜き。写真があれば写真、なければ具材たちがレシピの顔になる */
export function Face({
  recipe,
  index,
  size,
  eager,
}: {
  recipe: RecipeCard;
  index: number;
  size: "card" | "row";
  eager?: boolean;
}) {
  const card = size === "card";
  const box = card ? "aspect-square w-full pb-2.5" : "size-[84px] flex-none pb-[5px]";
  if (recipe.image_path)
    return (
      <img
        src={photoUrl(recipe.image_path, "s")}
        alt=""
        width={card ? 264 : 84}
        height={card ? 264 : 84}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        className={`mochi block object-cover ${card ? "aspect-square w-full" : "size-[84px] flex-none"} cut-kaku`}
      />
    );
  return (
    <span
      className={`mochi flex items-end justify-center ${box} ${colorClass(recipe.color)} ${cutFor(index)}`}
    >
      <span className={card ? "lg:[zoom:1.3] xl:[zoom:1.6]" : ""}>
        <MateGroup mates={recipe.mates} size={card ? 103 : 54} />
      </span>
    </span>
  );
}
