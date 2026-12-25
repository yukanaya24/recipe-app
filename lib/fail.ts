import "server-only";

export type Result = { error?: string };
export const LOGIN_AGAIN = "ログインが切れました。もう一度ログインしてください";

/** DBの件数の上限に達したときのエラーか */
export const isLimit = (error: { code?: string } | null) => error?.code === "LIMIT";

/** 詳しい理由はサーバーの記録にだけ残し、画面には決まった文を返す */
export function fail(where: string, cause: unknown, message: string): { error: string } {
  const e = cause as { code?: string; message?: string } | null;
  console.error(`[${where}]`, e?.code ?? "", e?.message ?? cause);
  return { error: message };
}
