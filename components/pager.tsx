import Link from "next/link";
import { button } from "@/components/ui";

/** 20件ずつの前後の移動 */
export function Pager({ path, q, page, more }: { path: string; q: string; page: number; more: boolean }) {
  if (page === 1 && !more) return null;
  const href = (n: number) => {
    const params = new URLSearchParams({ ...(q && { q }), ...(n > 1 && { page: String(n) }) }).toString();
    return params ? `${path}?${params}` : path;
  };
  return (
    <nav aria-label="ページ" className="mt-10 flex justify-center gap-3">
      {page > 1 && (
        <Link href={href(page - 1)} className={button.subSmall}>
          前の20件
        </Link>
      )}
      {more && (
        <Link href={href(page + 1)} className={button.subSmall}>
          次の20件
        </Link>
      )}
    </nav>
  );
}
