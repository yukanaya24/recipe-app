/** ログイン後の戻り先。自サイト内のパスだけを許す */
export function safeNext(value: string | null | undefined, fallback = "/recipes"): string {
  if (!value?.startsWith("/")) return fallback;
  try {
    const url = new URL(value, "https://self.invalid");
    if (url.origin !== "https://self.invalid") return fallback;
    const path = url.pathname + url.search;
    return path.startsWith("//") ? fallback : path;
  } catch {
    return fallback;
  }
}
