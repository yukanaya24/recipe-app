import { expect, it } from "vitest";
import { parseRecipe, splitIngredient, toMinutes, toText } from "@/lib/import/parse-recipe";

const page = (ld: unknown) =>
  `<html><head><title>サイト名</title><meta property="og:title" content="肉じゃが &amp; 煮物"><script type="application/ld+json">${typeof ld === "string" ? ld : JSON.stringify(ld)}</script></head></html>`;

it("標準的なレシピ", () => {
  expect(
    parseRecipe(
      page({
        "@type": "Recipe",
        name: "肉じゃが",
        recipeYield: "４人分",
        totalTime: "PT1H10M",
        recipeIngredient: ["じゃがいも 4個", "しょうゆ　大さじ3", "塩 少々", "だし"],
        recipeInstructions: [
          { "@type": "HowToStep", text: "1. 切る" },
          { "@type": "HowToStep", text: "煮る<br>20分" },
        ],
      }),
    ),
  ).toEqual({
    title: "肉じゃが",
    servings: 4,
    cookMinutes: 70,
    complete: true,
    steps: ["切る", "煮る 20分"],
    ingredients: [
      { name: "じゃがいも", amount: "4個" },
      { name: "しょうゆ", amount: "大さじ3" },
      { name: "塩", amount: "少々" },
      { name: "だし", amount: "" },
    ],
  });
});
it("@graph、型の配列、HowToSection", () => {
  const r = parseRecipe(
    page({
      "@graph": [
        { "@type": "WebSite" },
        {
          "@type": ["Recipe", "NewsArticle"],
          name: "煮物",
          recipeIngredient: "水 200ml",
          recipeInstructions: [
            {
              "@type": "HowToSection",
              itemListElement: [
                { "@type": "HowToStep", text: "A" },
                { "@type": "HowToStep", text: "B" },
              ],
            },
          ],
        },
      ],
    }),
  );
  expect(r.steps).toEqual(["A", "B"]);
  expect(r.ingredients).toEqual([{ name: "水", amount: "200ml" }]);
});
it("手順が1つの文字列、JSON内の生の改行", () => {
  expect(
    parseRecipe(
      page(
        `{"@type":"Recipe","name":"汁",\n"recipeIngredient":["味噌 大さじ2"],"recipeInstructions":"<p>① 溶く</p><p>② 煮る</p>"}`,
      ),
    ).steps,
  ).toEqual(["溶く", "煮る"]);
});
it("レシピ情報がない・壊れているときは料理名だけ", () => {
  for (const ld of ["{壊れ", { "@type": "Article" }]) {
    const r = parseRecipe(page(ld));
    expect(r).toMatchObject({ title: "肉じゃが & 煮物", complete: false, ingredients: [], steps: [] });
  }
});
it("タグはただの文字にする", () => {
  expect(parseRecipe(page({ "@type": "Recipe", name: "<img src=x onerror=alert(1)>煮物" })).title).toBe(
    "煮物",
  );
});
it("「…」が長く続く材料でもすぐ終わる", () => {
  const long = "…".repeat(1_000_000);
  const start = performance.now();
  const { ingredients } = parseRecipe(
    page({ "@type": "Recipe", recipeIngredient: ["塩 少々", ...Array(150).fill("…".repeat(5000)), long] }),
  );
  const one = parseRecipe(page({ "@type": "Recipe", recipeIngredient: `${long}x` })).ingredients;
  expect(performance.now() - start).toBeLessThan(2000);
  expect(ingredients).toHaveLength(100);
  expect(ingredients[0]).toEqual({ name: "塩", amount: "少々" });
  expect(one).toEqual([{ name: "…".repeat(100), amount: "" }]);
});
it("タグが重なりすぎたら、そこまでに読めた分だけを使う", () => {
  const deep = (n: number) => `${"<b>".repeat(n)}中${"</b>".repeat(n)}`;
  expect(toText(`前${deep(500)}後`)).toBe("前中後");
  expect(toText(`前${deep(501)}後`)).toBe("前");
  // 閉じていれば、何個並んでいても数えない
  expect(toText("<p>あ</p><br><img>".repeat(2000)).split("\n")).toHaveLength(2000);

  const ld = (name: string) =>
    `<script type="application/ld+json">${JSON.stringify({ "@type": "Recipe", name })}</script>`;
  expect(parseRecipe(`${ld("前")}${deep(501)}`).title).toBe("前");
  expect(parseRecipe(`<title>題</title>${deep(501)}${ld("後")}`).title).toBe("題");
});
it("閉じないタグや合わない閉じタグが続く2MBのページでも、すぐ終わる", () => {
  const fill = (tag: string, bytes: number) => tag.repeat(bytes / tag.length);
  const MB = 1024 * 1024;
  const bad = {
    閉じない: fill("<b>", 2 * MB),
    合わない閉じタグ: fill("</i>", 2 * MB),
    両方: fill("<b>", MB) + fill("</i>", MB),
    上限まで重ねてから合わない閉じタグ: "<b>".repeat(500) + fill("</i>", 2 * MB),
    閉じないform: fill("<form>", 2 * MB),
  };
  for (const [label, html] of Object.entries(bad)) {
    for (const [where, run] of [
      ["ページ", () => parseRecipe(html)],
      ["レシピの中", () => parseRecipe(page({ "@type": "Recipe", name: "煮物", recipeIngredient: [html] }))],
    ] as const) {
      const start = performance.now();
      run();
      expect(performance.now() - start, `${label} / ${where}`).toBeLessThan(2000);
    }
  }
}, 30_000);
it("分量と時間", () => {
  expect(splitIngredient("豚バラ肉 (薄切り) 200g")).toEqual({ name: "豚バラ肉 (薄切り)", amount: "200g" });
  expect(splitIngredient("砂糖 大さじ1と1/2")).toEqual({ name: "砂糖", amount: "大さじ1と1/2" });
  expect(toMinutes("PT45M")).toBe(45);
  expect(toMinutes("45分")).toBeNull();
});
