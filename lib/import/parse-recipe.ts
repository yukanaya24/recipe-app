import { type Handler, Parser } from "htmlparser2";

export type RecipeDraft = {
  title: string;
  servings: number | null;
  cookMinutes: number | null;
  ingredients: { name: string; amount: string }[];
  steps: string[];
  /** false なら料理名だけ。残りは手入力 */
  complete: boolean;
};
type Json = Record<string, unknown>;

const list = (v: unknown): unknown[] => (v == null ? [] : Array.isArray(v) ? v : [v]);
const isType = (v: unknown, type: string): v is Json =>
  typeof v === "object" &&
  v !== null &&
  list((v as Json)["@type"]).some((t) => String(t).replace(/^.*[/:]/, "") === type);

/** タグの重なりの上限。閉じないタグが大量に続くと、読む時間が急に増えるため */
const MAX_DEPTH = 500;

/** HTMLを読む。重なりが上限を超えたらそこでやめる(それまでに読めた分は handler に届いている) */
function readHtml(html: string, handler: Partial<Handler>) {
  let depth = 0;
  const parser = new Parser(
    {
      ...handler,
      onopentag(name, attribs, implied) {
        if (++depth > MAX_DEPTH) return parser.pause();
        handler.onopentag?.(name, attribs, implied);
      },
      onclosetag(name, implied) {
        depth--;
        handler.onclosetag?.(name, implied);
      },
    },
    { decodeEntities: true },
  );
  parser.end(html);
}

/** HTMLの断片を、改行を残したただの文字にする */
export function toText(v: unknown): string {
  if (typeof v !== "string" && typeof v !== "number") return "";
  let out = "";
  readHtml(String(v), {
    ontext: (t) => {
      out += t;
    },
    onopentagname: (n) => {
      if (/^(br|p|li|div)$/.test(n)) out += "\n";
    },
  });
  return out
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n\s*/g, "\n")
    .trim();
}

function findRecipe(v: unknown, depth = 0): Json | null {
  if (depth > 6 || typeof v !== "object" || v === null) return null;
  if (isType(v, "Recipe")) return v;
  for (const x of Array.isArray(v) ? v : [(v as Json)["@graph"], (v as Json).mainEntity]) {
    const hit = findRecipe(x, depth + 1);
    if (hit) return hit;
  }
  return null;
}

function toSteps(v: unknown, depth = 0): string[] {
  if (depth > 4) return [];
  return list(v)
    .flatMap((s) => {
      if (typeof s === "string") return toText(s).split("\n");
      if (typeof s !== "object" || s === null) return [];
      const o = s as Json;
      if (o.itemListElement && !o.text) return toSteps(o.itemListElement, depth + 1);
      return [toText(o.text ?? o.name).replace(/\n/g, " ")];
    })
    .map((s) => s.replace(/^\s*(?:[(（]?\d{1,2}[)）.．、:：]|[①-⑳])\s*/, "").trim())
    .filter(Boolean);
}

const AMOUNT =
  /^(.*?\S)[\s　:：…]+((?:(?:大さじ|小さじ|カップ|約|各)\s*)*[\d０-９½¼¾⅓⅔].*|少々|適量|適宜|ひとつまみ|お好みで|少量)$/;
export function splitIngredient(line: string): { name: string; amount: string } {
  const m = AMOUNT.exec(line);
  return m
    ? { name: (m[1] ?? "").slice(0, 100), amount: (m[2] ?? "").slice(0, 50) }
    : { name: line.slice(0, 100), amount: "" };
}

export function toMinutes(v: unknown): number | null {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:[\d.]+S)?)?$/.exec(String(v ?? ""));
  const n = m ? Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
  return n >= 1 && n <= 10_000 ? n : null;
}

function toServings(v: unknown): number | null {
  for (const x of list(v)) {
    const n = Number(/\d+/.exec(String(x).normalize("NFKC"))?.[0]);
    if (n >= 1 && n <= 100) return n;
  }
  return null;
}

export function parseRecipe(html: string): RecipeDraft {
  const scripts: string[] = [];
  let inLd = false,
    inTitle = false,
    title = "",
    ogTitle = "";
  readHtml(html, {
    onopentag(name, a) {
      if (name === "script" && /^application\/ld\+json/i.test(a.type ?? "")) {
        inLd = true;
        scripts.push("");
      }
      if (name === "title" && !title) inTitle = true;
      if (name === "meta" && a.property === "og:title" && !ogTitle) ogTitle = a.content ?? "";
    },
    ontext(t) {
      if (inLd) scripts[scripts.length - 1] += t;
      if (inTitle) title += t;
    },
    onclosetag(name) {
      if (name === "script") inLd = false;
      if (name === "title") inTitle = false;
    },
  });

  let recipe: Json | null = null;
  for (const s of scripts) {
    try {
      // 文字列の中に生の改行を入れているサイトがあるため、空白に置き換える
      // biome-ignore lint/suspicious/noControlCharactersInRegex: 制御文字を取り除くのが目的
      recipe = findRecipe(JSON.parse(s.replace(/[\u0000-\u001f]+/g, " ")));
    } catch {
      /* 壊れたJSONは飛ばす */
    }
    if (recipe) break;
  }
  // 長い文字列は splitIngredient の照合が極端に遅くなるため、数と長さを絞ってから渡す
  const ingredients = list(recipe?.recipeIngredient ?? recipe?.ingredients)
    .slice(0, 100)
    .map((x) => toText(x).replace(/\n/g, " ").slice(0, 200))
    .filter(Boolean)
    .map(splitIngredient);
  const steps = toSteps(recipe?.recipeInstructions)
    .slice(0, 100)
    .map((s) => s.slice(0, 2000));
  return {
    title: (toText(recipe?.name) || toText(ogTitle) || toText(title)).replace(/\n/g, " ").slice(0, 100),
    servings: toServings(recipe?.recipeYield),
    cookMinutes: toMinutes(recipe?.totalTime) ?? toMinutes(recipe?.cookTime),
    ingredients,
    steps,
    complete: ingredients.length > 0 && steps.length > 0,
  };
}
