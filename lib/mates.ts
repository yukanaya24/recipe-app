/** 歩く具材。絵は public/mates/{key}.svg(静止)と {key}-walk.svg(足踏み) */
export const MATES = {
  ninjin: "にんじん",
  tomato: "トマト",
  tamanegi: "たまねぎ",
  jagaimo: "じゃがいも",
  nasu: "なす",
  broccoli: "ブロッコリー",
  shiitake: "しいたけ",
  tamago: "たまご",
  onigiri: "おにぎり",
  pan: "しょくぱん",
  sakana: "さかな",
  ebi: "えびフライ",
  ichigo: "いちご",
  pudding: "プリン",
  lemon: "レモン",
  corn: "とうもろこし",
  niku: "おにく",
  negi: "ながねぎ",
} as const;
export type Mate = keyof typeof MATES;

export const COLORS = {
  momo: "bg-momo",
  tamago: "bg-tamago",
  melon: "bg-melon",
  soda: "bg-soda",
  budou: "bg-budou",
  anzu: "bg-anzu",
} as const;
export type Color = keyof typeof COLORS;

// 上から順に照合する。「玉ねぎ」が「ねぎ」に当たらないよう、たまねぎを先に置く
const RULES: [Mate, RegExp][] = [
  ["ninjin", /にんじん|ニンジン|人参/],
  ["tomato", /トマト/],
  ["tamanegi", /玉ねぎ|玉ネギ|たまねぎ|タマネギ|玉葱/],
  ["jagaimo", /じゃがいも|ジャガイモ|じゃが芋|新じゃが|メークイン|男爵/],
  ["nasu", /なす|ナス|茄子/],
  ["broccoli", /ブロッコリー/],
  ["shiitake", /しいたけ|シイタケ|椎茸|しめじ|えのき|まいたけ|舞茸|エリンギ|マッシュルーム|きのこ/],
  ["tamago", /卵|たまご|玉子/],
  ["onigiri", /ごはん|ご飯|もち米|米(?!酢|油|粉|麹|こうじ|ぬか|みそ|味噌)/],
  ["pan", /食パン|バゲット|パン(?!粉|ケーキ|チェッタ)/],
  [
    "sakana",
    /魚(?!醤|介)|鮭|サーモン|さば|サバ|鯖|ぶり|ブリ|鰤|まぐろ|マグロ|たら(?!こ)|あじ|アジ|いわし|イワシ|さんま|ツナ/,
  ],
  ["ebi", /えび|エビ|海老/],
  ["ichigo", /いちご|イチゴ|苺/],
  ["pudding", /プリン|ゼラチン|生クリーム/],
  ["lemon", /レモン(?!グラス)/],
  ["corn", /とうもろこし|トウモロコシ|コーン(?!スターチ|フレーク)/],
  [
    "niku",
    /肉(?!桂)|鶏もも|鶏むね|鶏胸|ささみ|手羽|牛こま|豚こま|豚バラ|牛バラ|ベーコン|ハム|ソーセージ|ウインナー/,
  ],
  ["negi", /ねぎ|ネギ|葱/],
];

/** 材料名に合う具材。なければ null */
export const mateFor = (ingredient: string): Mate | null =>
  RULES.find(([, re]) => re.test(ingredient))?.[0] ?? null;

/** レシピの顔になる具材(最大3つ)。1つ目がまんなかに大きく立つ */
export function matesFor(title: string, ingredients: { name: string }[]): Mate[] {
  const found = [title, ...ingredients.map((i) => i.name)].map(mateFor).filter((m) => m !== null);
  return [...new Set(found)].slice(0, 3);
}

export const mateSrc = (mate: Mate, walking = false) => `/mates/${mate}${walking ? "-walk" : ""}.svg`;
