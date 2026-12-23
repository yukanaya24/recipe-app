import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { MATES, type Mate, mateFor, mateSrc, matesFor } from "@/lib/mates";

it.each([
  ["牛こま切れ肉", "niku"],
  ["鶏もも肉", "niku"],
  ["新玉ねぎ", "tamanegi"],
  ["長ねぎ", "negi"],
  ["人参", "ninjin"],
  ["卵", "tamago"],
  ["米", "onigiri"],
  ["塩鮭", "sakana"],
  ["むきえび", "ebi"],
  ["食パン(6枚切り)", "pan"],
  ["レモン汁", "lemon"],
])("%s は %s", (name, mate) => expect(mateFor(name)).toBe(mate));

it.each(["米酢", "米油", "パン粉", "コーンスターチ", "魚醤", "肉桂", "たらこ", "しょうゆ", "砂糖", "水"])(
  "%s には出さない",
  (name) => expect(mateFor(name)).toBeNull(),
);

it("レシピの顔は重複なしで3つまで。料理名が先", () => {
  const names = ["牛こま切れ肉", "じゃがいも", "玉ねぎ", "にんじん"].map((name) => ({ name }));
  expect(matesFor("なすの煮物", names)).toEqual(["nasu", "niku", "jagaimo"]);
  expect(matesFor("おひたし", [{ name: "だし" }])).toEqual([]);
});

it("全員の絵がある", () => {
  for (const m of Object.keys(MATES) as Mate[])
    for (const walking of [false, true]) expect(existsSync(`public${mateSrc(m, walking)}`)).toBe(true);
});
