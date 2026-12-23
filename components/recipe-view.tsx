import type { CSSProperties, ReactNode } from "react";
import { Frill, MateGroup, MateImage } from "@/components/mate";
import { StepNumber, wrap } from "@/components/ui";
import { type Mate, mateFor } from "@/lib/mates";
import type { Recipe } from "@/lib/recipes";

function Fact({ value, unit, className }: { value: number; unit: string; className: string }) {
  return (
    <span
      className={`cut-maru grid size-[84px] flex-none place-content-center place-items-center font-display leading-[1.05] lg:size-24 ${className}`}
    >
      <span className={value >= 1000 ? "text-[22px] lg:text-[26px]" : "text-[30px] lg:text-[35px]"}>
        {value}
      </span>
      <span className="text-[14px]">{unit}</span>
    </span>
  );
}

/** レシピの詳細。自分の画面、グループの画面、公開リンクで同じものを使う */
export function RecipeView({
  recipe,
  photo,
  top,
  hop,
  children,
}: {
  recipe: Recipe;
  photo: string | null;
  top: ReactNode;
  hop?: boolean;
  children?: ReactNode;
}) {
  // スマホでは料理名が白い面、PCでは色の面に乗る。同じ文字を2回書かないよう、色のほうを切り替える
  const face = { "--face": `var(--color-${recipe.color})` } as CSSProperties;
  const hopping: Mate[] = hop ? recipe.mates : [];
  const rowMates = recipe.ingredients.map((row) => mateFor(row.name));
  const hasRowMate = rowMates.some(Boolean);
  return (
    <main>
      <header style={face} className="lg:bg-(--face)">
        <div className="mx-auto lg:grid lg:max-w-[1280px] lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-x-10 lg:px-16 lg:pt-[30px]">
          <div className="bg-(--face) px-5 pt-3 lg:col-span-2 lg:bg-transparent lg:p-0">{top}</div>
          <div className="flex min-h-[258px] items-end justify-center overflow-x-clip bg-(--face) lg:col-start-2 lg:row-start-2 lg:min-h-[340px] lg:overflow-visible lg:bg-transparent">
            {photo ? (
              <img
                src={photo}
                alt={`${recipe.title}の写真`}
                width={440}
                height={330}
                fetchPriority="high"
                className={`cut-kaku mt-2 mb-5 aspect-[4/3] w-[calc(100%-40px)] max-w-[480px] object-cover lg:mb-8 lg:w-[440px] ${hop ? "hop" : ""}`}
              />
            ) : (
              <span className="-mb-[3px] lg:[zoom:1.25] xl:[zoom:1.59]">
                <MateGroup mates={recipe.mates} size={176} wide hop={hopping} />
              </span>
            )}
          </div>
          <div style={{ color: "var(--face)" }} className="lg:hidden">
            <div aria-hidden className="frill" />
          </div>
          <div className="mx-auto flex w-full max-w-[520px] flex-col gap-3.5 px-5 pt-[22px] lg:col-start-1 lg:row-start-2 lg:mx-0 lg:max-w-none lg:gap-5 lg:px-0 lg:pt-11 lg:pb-11">
            <h1 className="text-[37px] leading-[1.25] [overflow-wrap:anywhere] lg:text-[66px] lg:leading-[1.2]">
              {recipe.title}
            </h1>
            {recipe.description && (
              <p className="whitespace-pre-line [overflow-wrap:anywhere] lg:max-w-[24em] lg:text-balance lg:text-[18px]">
                {recipe.description}
              </p>
            )}
            {(recipe.servings || recipe.cook_minutes) && (
              <div className="flex gap-3.5 pt-1 lg:gap-4">
                {recipe.servings && (
                  <Fact
                    value={recipe.servings}
                    unit="人分"
                    className={`-rotate-6 ${recipe.color === "tamago" ? "bg-melon" : "bg-tamago"}`}
                  />
                )}
                {recipe.cook_minutes && (
                  <Fact
                    value={recipe.cook_minutes}
                    unit="分"
                    className={`rotate-[5deg] ${recipe.color === "momo" ? "bg-soda" : "bg-momo"}`}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </header>
      <div className="hidden lg:block">
        <Frill color={recipe.color} />
      </div>
      <div
        className={`${wrap} flex flex-col gap-[42px] pt-[42px] pb-16 lg:grid lg:grid-cols-2 lg:gap-x-20 lg:gap-y-12 lg:pt-12`}
      >
        <section className="flex flex-col gap-2">
          <h2 className="text-[23px] lg:text-[27px]">材料</h2>
          {recipe.ingredients.length === 0 && <p className="text-azuki-soft">まだ書かれていません</p>}
          <ul>
            {recipe.ingredients.map((row, i) => {
              const mate = rowMates[i];
              return (
                <li
                  // biome-ignore lint/suspicious/noArrayIndexKey: 並びが変わらない、表示だけの行
                  key={i}
                  className="flex min-h-14 items-center gap-3 border-line border-b-2 py-1.5"
                >
                  {mate ? (
                    <MateImage mate={mate} size={36} />
                  ) : (
                    // 材料名の行頭をそろえるための、絵と同じ幅の空き
                    hasRowMate && <span aria-hidden className="w-9 flex-none" />
                  )}
                  <span className="min-w-0 flex-1 text-[17px] [overflow-wrap:anywhere]">{row.name}</span>
                  <span className="max-w-[55%] flex-none text-right font-display text-[18px] [overflow-wrap:anywhere]">
                    {row.amount}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
        <section className="flex flex-col gap-5">
          <h2 className="text-[23px] lg:text-[27px]">作り方</h2>
          {recipe.steps.length === 0 && <p className="text-azuki-soft">まだ書かれていません</p>}
          <ol className="flex flex-col gap-6">
            {recipe.steps.map((step, i) => (
              <li
                // biome-ignore lint/suspicious/noArrayIndexKey: 並びが変わらない、表示だけの行
                key={i}
                className="grid grid-cols-[48px_minmax(0,1fr)] items-start gap-3.5"
              >
                <StepNumber index={i} />
                <p className="whitespace-pre-line pt-2 text-[17px] leading-[1.8] [overflow-wrap:anywhere]">
                  {step}
                </p>
              </li>
            ))}
          </ol>
        </section>
        {recipe.source_url && /^https?:\/\//i.test(recipe.source_url) && (
          <p className="lg:col-span-2">
            <a
              href={recipe.source_url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex min-h-11 items-center underline underline-offset-4"
            >
              元のレシピ
            </a>
          </p>
        )}
        {children}
      </div>
    </main>
  );
}
