import { unstable_rethrow } from "next/navigation";
import type { Result } from "@/lib/fail";

/** 電波が切れても画面ごと消えないよう、失敗を文にして返す。ページ移動の合図はそのまま通す */
export async function attempt(run: () => Promise<Result | undefined>): Promise<Result> {
  try {
    return (await run()) ?? {};
  } catch (e) {
    unstable_rethrow(e);
    return { error: "通信できませんでした。電波を確認して、もう一度お試しください" };
  }
}
