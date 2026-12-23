"use client";
import { useActionState } from "react";
import { updateProfile } from "@/app/me/actions";
import { MateImage } from "@/components/mate";
import { MatePicker } from "@/components/pickers";
import { button, field, label } from "@/components/ui";
import { attempt } from "@/lib/attempt";
import type { Result } from "@/lib/fail";
import type { Mate } from "@/lib/mates";

type State = Result & { ok?: boolean; name: string; mate: Mate };

export function ProfileForm({ name, mate }: { name: string; mate: Mate }) {
  const [state, submit, pending] = useActionState(
    async (now: State, form: FormData): Promise<State> => {
      const result: Result & { ok?: boolean } = await attempt(() => updateProfile(now, form));
      return { ...result, name: String(form.get("display_name")), mate: form.get("mate") as Mate };
    },
    { name, mate },
  );
  return (
    <form action={submit} className="flex flex-col gap-5">
      <label className={label}>
        表示名
        <input
          name="display_name"
          required
          maxLength={40}
          defaultValue={state.name}
          autoComplete="nickname"
          className={`${field} text-azuki`}
        />
        <span className="text-[13px]">グループの人に見える名前です</span>
      </label>
      <MatePicker legend="自分の具材" name="mate" key={state.mate} defaultValue={state.mate} />
      <div role="status" className="flex items-end gap-2 empty:hidden">
        {state.ok && !pending && (
          <>
            <span className="hop">
              <MateImage mate={state.mate} size={54} />
            </span>
            <p className="font-display text-[17px]">保存しました</p>
          </>
        )}
      </div>
      {state.error && (
        <p role="alert" className="text-[15px] text-berry">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className={button.main}>
        {pending ? "保存しています" : "保存する"}
      </button>
    </form>
  );
}
