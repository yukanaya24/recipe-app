"use client";
import { useEffect, useId, useRef } from "react";
import { Frill } from "@/components/mate";
import { button } from "@/components/ui";

/** 下から出るシート。dialog 要素なので、フォーカスの閉じ込めと Esc はブラウザが受け持つ */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: 背景を押して閉じるため。キーボードでは Esc で閉じる
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="inset-x-0 top-auto bottom-0 mx-auto max-h-[92dvh] w-full max-w-[640px] flex-col bg-transparent text-azuki backdrop:bg-azuki/55 open:flex"
    >
      <Frill color="white" up />
      <div className="flex min-h-0 flex-col gap-[18px] overflow-y-auto bg-white px-5 pt-4 pb-7">
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-[24px]">
            {title}
          </h2>
          <button type="button" onClick={onClose} className={`${button.text} min-w-11 flex-none justify-end`}>
            閉じる
          </button>
        </div>
        {open && children}
      </div>
    </dialog>
  );
}

/** 削除や退会の前に、何が起きるかを伝えて確かめる */
export function Confirm({
  open,
  onClose,
  title,
  body,
  action,
  onConfirm,
  pending,
  error,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  body: string;
  action: string;
  onConfirm: () => void;
  pending: boolean;
  error?: string;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p>{body}</p>
      {error && (
        <p role="alert" className="text-[15px] text-berry">
          {error}
        </p>
      )}
      <button type="button" disabled={pending} onClick={onConfirm} className={`${button.sub} text-berry`}>
        {pending ? "お待ちください" : action}
      </button>
    </Sheet>
  );
}
