import { expect, it } from "vitest";
import { cutFor } from "@/components/ui";
import { dayLabel, likePatterns } from "@/lib/format";
import { recipeInput } from "@/lib/input";
import { isPhotoPath } from "@/lib/photo";
import { groupLabel, pageNumber } from "@/lib/recipes";

it.each([
  ["2026-12-23T01:00:00+09:00", "今日"],
  ["2026-12-22T23:59:00+09:00", "昨日"],
  ["2026-12-20T12:00:00+09:00", "日曜日"],
  ["2026-12-14T12:00:00+09:00", "12月14日"],
  ["2025-12-14T12:00:00+09:00", "2025年12月14日"],
])("%s は %s", (iso, label) =>
  // UTCではまだ22日の時刻。日本時間で数える
  expect(dayLabel(iso, new Date("2026-12-23T02:00:00+09:00"))).toBe(label),
);

it("検索語の記号は、ただの文字として扱う", () => {
  expect(likePatterns("  肉　じゃが ")).toEqual(["%肉%", "%じゃが%"]);
  expect(likePatterns("100%_\\")).toEqual(["%100\\%\\_\\\\%"]);
  expect(likePatterns("*")).toEqual(["%_%"]);
  expect(likePatterns(" ")).toEqual([]);
});

it("型抜きは、2列でも4列でも、となり同士が違う形", () => {
  for (let i = 0; i < 40; i++) {
    if (i % 4 !== 3) expect(cutFor(i)).not.toBe(cutFor(i + 1));
    expect(cutFor(i)).not.toBe(cutFor(i + 2));
    expect(cutFor(i)).not.toBe(cutFor(i + 4));
  }
});

const valid = {
  title: " 肉じゃが ",
  description: "",
  servings: "４",
  cookMinutes: "",
  ingredients: [
    { name: "肉", amount: "200g" },
    { name: " ", amount: "" },
  ],
  steps: ["切る", ""],
  sourceUrl: "",
  mates: ["niku", "niku"],
};
it("レシピの入力を整える", () => {
  expect(recipeInput.parse(valid)).toEqual({
    title: "肉じゃが",
    description: "",
    servings: 4,
    cookMinutes: null,
    ingredients: [{ name: "肉", amount: "200g" }],
    steps: ["切る"],
    sourceUrl: null,
    mates: ["niku"],
  });
});
it.each([
  { title: " " },
  { servings: "0" },
  { servings: "1.5" },
  { cookMinutes: "10001" },
  { sourceUrl: "javascript:alert(1)" },
  { mates: ["ufo"] },
  { ingredients: [{ name: "", amount: "1個" }] },
])("%o は断る", (bad) => expect(recipeInput.safeParse({ ...valid, ...bad }).success).toBe(false));

it("共有先の表示とページ番号", () => {
  expect(groupLabel([])).toBeNull();
  expect(groupLabel(["山田家の台所"])).toBe("山田家の台所に共有");
  expect(groupLabel(["a", "b"])).toBe("2つのグループに共有");
  expect([pageNumber("3"), pageNumber("-1"), pageNumber("x"), pageNumber(undefined)]).toEqual([3, 1, 1, 1]);
});

it("写真のパスは決まった形だけ", () => {
  const id = "00000000-0000-4000-8000-00000000000a";
  expect(isPhotoPath(`${id}/${id}/${id}.jpg`)).toBe(true);
  for (const bad of [`${id}/${id}/../../${id}/${id}/${id}.jpg`, `${id}/${id}/${id}-s.jpg`, `${id}/${id}.jpg`])
    expect(isPhotoPath(bad)).toBe(false);
});
