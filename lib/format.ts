const TZ = "Asia/Tokyo";
const day = (d: Date) => Math.floor((d.getTime() + 9 * 3600_000) / 86_400_000);

/** 今日 / 昨日 / 日曜日 / 12月14日 / 2025年12月14日 */
export function dayLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const diff = day(now) - day(d);
  if (diff <= 0) return "今日";
  if (diff === 1) return "昨日";
  const part = (options: Intl.DateTimeFormatOptions, date = d) =>
    new Intl.DateTimeFormat("ja-JP", { timeZone: TZ, ...options }).format(date);
  if (diff < 7) return part({ weekday: "long" });
  const sameYear = part({ year: "numeric" }) === part({ year: "numeric" }, now);
  return part({ year: sameYear ? undefined : "numeric", month: "long", day: "numeric" });
}

/** 検索語を ilike の形にする。% や _ はただの文字として扱う。* はAPIが % に変えるので、任意の1文字にする */
export const likePatterns = (q: string): string[] =>
  q
    .trim()
    .slice(0, 100)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 5)
    .map((word) => `%${word.replace(/[\\%_]/g, "\\$&").replace(/\*/g, "_")}%`);
