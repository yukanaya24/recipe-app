"use client";
import { useActionState } from "react";
import { joinGroup } from "@/app/groups/actions";
import { button } from "@/components/ui";
import { attempt } from "@/lib/attempt";
import type { Result } from "@/lib/fail";

export function JoinButton({ token }: { token: string }) {
  const [state, submit, pending] = useActionState(
    (state: Result) => attempt(() => joinGroup(token, state)),
    {},
  );
  return (
    <form action={submit} className="flex w-full flex-col gap-3">
      <button type="submit" disabled={pending} className={`${button.main} min-h-14! w-full text-[19px]!`}>
        {pending ? "お待ちください" : "参加する"}
      </button>
      {state.error && (
        <p role="alert" className="text-[15px] text-berry">
          {state.error}
        </p>
      )}
    </form>
  );
}
