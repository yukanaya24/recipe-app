"use client";
import { useState, useTransition } from "react";
import { deleteRecipe } from "@/app/recipes/actions";
import { Confirm } from "@/components/sheet";
import { button } from "@/components/ui";
import { attempt } from "@/lib/attempt";

export function DeleteRecipe({ id, title }: { id: string; title: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <div className="lg:col-span-2">
      <button type="button" onClick={() => setOpen(true)} className={button.danger}>
        このレシピを削除
      </button>
      <Confirm
        open={open}
        onClose={() => setOpen(false)}
        title="レシピを削除"
        body={`「${title}」を削除します。写真も消え、共有した相手からも見えなくなります。元には戻せません。`}
        action="削除する"
        pending={pending}
        error={error}
        onConfirm={() => start(async () => setError((await attempt(() => deleteRecipe(id))).error))}
      />
    </div>
  );
}
