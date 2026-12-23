const NAME = /^[0-9a-f-]{36}(-s)?\.jpg$/;
export const isPhotoName = (name: string) => NAME.test(name);

/** DBに入れる元の写真のパス。{owner_id}/{recipe_id}/{uuid}.jpg だけ */
export const isPhotoPath = (path: string) => /^([0-9a-f-]{36}\/){2}[0-9a-f-]{36}\.jpg$/.test(path);

/** 一覧用の縮小写真 */
export const thumbPath = (path: string) => path.replace(/\.jpg$/, "-s.jpg");

/** 写真の表示URL。毎回同じURLなので、2回目からはブラウザのキャッシュで出る */
export function photoUrl(imagePath: string, size: "s" | "full" = "full"): string {
  const [, recipeId, file] = (size === "s" ? thumbPath(imagePath) : imagePath).split("/");
  return `/photo/${recipeId}/${file}`;
}
