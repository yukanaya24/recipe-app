"use client";
import { useActionState } from "react";
import { MatePicker } from "@/components/pickers";
import { button, field, label, plainField } from "@/components/ui";
import { attempt } from "@/lib/attempt";
import type { Result } from "@/lib/fail";
import type { Mate } from "@/lib/mates";

type Props = { action: (state: Result, form: FormData) => Promise<Result>; next: string; signUp?: boolean };

export function AuthForm({ action, next, signUp }: Props) {
  const [state, submit, pending] = useActionState(
    async (state: Result, form: FormData) => {
      const result = await attempt(() => action(state, form));
      // React は送信後に入力欄を空にするので、打ち直さなくて済むように覚えておく
      return {
        ...result,
        email: String(form.get("email")),
        name: String(form.get("display_name") ?? ""),
        mate: form.get("mate") as Mate | null,
      };
    },
    {} as Result & { email?: string; name?: string; mate?: Mate | null },
  );
  return (
    <form action={submit} className="flex flex-col gap-5">
      <input type="hidden" name="next" value={next} />
      {signUp && (
        <label className={label}>
          表示名
          <input
            name="display_name"
            required
            maxLength={40}
            autoComplete="nickname"
            defaultValue={state.name}
            className={`${field} text-azuki`}
          />
          <span className="text-[13px]">グループの人に見える名前です</span>
        </label>
      )}
      <label className={label}>
        メールアドレス
        <input
          name="email"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
          defaultValue={state.email}
          className={`${plainField} text-azuki`}
        />
      </label>
      <label className={label}>
        パスワード
        <input
          name="password"
          type="password"
          required
          minLength={signUp ? 10 : undefined}
          maxLength={72}
          autoComplete={signUp ? "new-password" : "current-password"}
          className={`${plainField} text-azuki`}
        />
        {signUp && <span className="text-[13px]">10文字以上</span>}
      </label>
      {signUp && (
        <MatePicker
          legend="自分の具材を1人選ぶ（あとで変えられます）"
          name="mate"
          key={state.mate}
          defaultValue={state.mate ?? "ninjin"}
        />
      )}
      {state.error && (
        <p role="alert" className="text-[15px] text-berry">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className={button.main}>
        {pending ? "お待ちください" : signUp ? "登録する" : "ログイン"}
      </button>
    </form>
  );
}
