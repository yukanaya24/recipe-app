"use client";
import { useEffect } from "react";

/** 「できた」の印をURLから消す。再読み込みでもう一度跳ねないように */
export function ForgetQuery({ name }: { name: string }) {
  useEffect(() => {
    const url = new URL(location.href);
    url.searchParams.delete(name);
    history.replaceState(null, "", url);
  }, [name]);
  return null;
}
