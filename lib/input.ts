import { z } from "zod";
import { COLORS, type Color, MATES, type Mate } from "@/lib/mates";

/** 画面から届く値の検査。サーバーだけで使う(ブラウザに zod を送らないため) */
export const id = z.uuid();
export const inviteToken = z.string().regex(/^[0-9a-f]{64}$/);
export const mate = z.enum(Object.keys(MATES) as [Mate, ...Mate[]]);
export const color = z.enum(Object.keys(COLORS) as [Color, ...Color[]]);
export const displayName = z.string().trim().min(1).max(40);
export const groupName = z.string().trim().min(1).max(50);

const optionalInt = (max: number) =>
  z
    .string()
    .max(20)
    .transform((s) => s.normalize("NFKC").trim())
    .refine((s) => s === "" || (/^\d+$/.test(s) && Number(s) >= 1 && Number(s) <= max))
    .transform((s) => (s === "" ? null : Number(s)));

export const recipeInput = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().max(2000),
  servings: optionalInt(100),
  cookMinutes: optionalInt(10_000),
  ingredients: z
    .array(z.object({ name: z.string().trim().max(100), amount: z.string().trim().max(50) }))
    .max(100)
    .refine((rows) => rows.every((r) => r.name || !r.amount))
    .transform((rows) => rows.filter((r) => r.name)),
  steps: z
    .array(z.string().trim().max(2000))
    .max(100)
    .transform((rows) => rows.filter(Boolean)),
  sourceUrl: z
    .string()
    .trim()
    .max(2000)
    .refine((s) => s === "" || (/^https?:\/\//i.test(s) && URL.canParse(s)))
    .transform((s) => s || null),
  mates: z
    .array(mate)
    .max(3)
    .transform((m) => [...new Set(m)]),
});
export type RecipeInput = z.input<typeof recipeInput>;

const MESSAGES: Record<string, string> = {
  title: "料理名を、1〜100文字で入れてください",
  description: "説明は2000文字までです",
  servings: "何人分は、1〜100の数字で入れてください",
  cookMinutes: "時間は、1〜10000の数字で入れてください",
  ingredients: "材料は100行まで、名前は100文字、分量は50文字までです",
  steps: "手順は100行まで、1つの手順は2000文字までです",
  sourceUrl: "元のURLは、https:// から始まる形で入れてください",
};
export const recipeError = (error: z.ZodError): string =>
  (error.issues[0]?.code === "custom" && error.issues[0].path[0] === "ingredients"
    ? "分量だけの行があります。材料の名前も入れてください"
    : MESSAGES[String(error.issues[0]?.path[0])]) ?? "入力を確認してください";
