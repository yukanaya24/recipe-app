"use client";
import { useActionState, useState, useTransition } from "react";
import { createGroup, createInvite, deleteGroup, removeMember, updateGroup } from "@/app/groups/actions";
import { CopyLink } from "@/components/copy-link";
import { ColorPicker, MatePicker } from "@/components/pickers";
import { Confirm, Sheet } from "@/components/sheet";
import { button, field, label } from "@/components/ui";
import { attempt } from "@/lib/attempt";
import type { Result } from "@/lib/fail";
import type { Color, Mate } from "@/lib/mates";

type Look = { name: string; mate: Mate; color: Color };

function Fields({ look }: { look: Look }) {
  return (
    <>
      <label className={label}>
        グループ名
        <input
          name="name"
          required
          maxLength={50}
          defaultValue={look.name}
          autoComplete="off"
          className={`${field} text-azuki`}
        />
      </label>
      <ColorPicker name="color" defaultValue={look.color} />
      <MatePicker legend="目印の具材" name="mate" defaultValue={look.mate} />
    </>
  );
}

const Problem = ({ text }: { text?: string }) =>
  text ? (
    <p role="alert" className="text-[15px] text-berry">
      {text}
    </p>
  ) : null;

/** シートを開くたびに作り直されるので、前のエラーや書きかけは残らない */
function GroupForm({
  look,
  action,
  submitText,
}: {
  look: Look;
  action: (state: Result, form: FormData) => Promise<Result>;
  submitText: string;
}) {
  const [state, submit, pending] = useActionState(
    async (now: Result & { look: Look }, form: FormData) => ({
      ...(await attempt(() => action(now, form))),
      // 送信後に入力欄が元に戻るため、失敗したときに備えて覚えておく
      look: Object.fromEntries(form) as unknown as Look,
    }),
    { look },
  );
  return (
    <form action={submit} className="flex flex-col gap-5">
      <Fields key={`${state.look.mate}/${state.look.color}`} look={state.look} />
      <Problem text={state.error} />
      <button type="submit" disabled={pending} className={button.main}>
        {pending ? "お待ちください" : submitText}
      </button>
    </form>
  );
}

export function NewGroup() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${button.main} self-center`}>
        グループをつくる
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="グループをつくる">
        <GroupForm
          look={{ name: "", mate: "shiitake", color: "melon" }}
          action={createGroup}
          submitText="つくる"
        />
      </Sheet>
    </>
  );
}

export function InviteButton({ groupId }: { groupId: string }) {
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState<string>();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  function make() {
    setError(undefined);
    start(async () => {
      const result = await createInvite(groupId).catch(() => ({
        error: "招待リンクをつくれませんでした。電波を確認して、もう一度お試しください",
      }));
      if ("error" in result) setError(result.error);
      else setToken(result.token);
    });
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={button.white}>
        招待
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="グループに招待">
        <p>リンクを送った人が、このグループに参加できます。7日で使えなくなります。</p>
        <Problem text={error} />
        {token ? (
          <div className="rounded-panel bg-momo p-[18px]">
            <CopyLink path={`/invite/${token}`} />
          </div>
        ) : (
          <button type="button" disabled={pending} onClick={make} className={button.main}>
            {pending ? "お待ちください" : "招待リンクをつくる"}
          </button>
        )}
      </Sheet>
    </>
  );
}

export function EditGroup({ id, look }: { id: string; look: Look }) {
  const [open, setOpen] = useState(false);
  async function save(state: Result, form: FormData) {
    const result = await updateGroup(id, state, form);
    if (!result.error) setOpen(false);
    return result;
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={button.subSmall}>
        名前や色を変える
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="名前や色を変える">
        <GroupForm look={look} action={save} submitText="保存する" />
      </Sheet>
    </>
  );
}

/** 押す → 確かめる → 実行。除名、退会、グループの削除で使う */
function Danger({
  text,
  title,
  body,
  action,
  run,
}: {
  text: string;
  title: string;
  body: string;
  action: string;
  run: () => Promise<{ error?: string }>;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <>
      <button
        type="button"
        aria-label={text === "外す" ? title : undefined}
        onClick={() => setOpen(true)}
        className={button.danger}
      >
        {text}
      </button>
      <Confirm
        open={open}
        onClose={() => setOpen(false)}
        title={title}
        body={body}
        action={action}
        pending={pending}
        error={error}
        onConfirm={() => start(async () => setError((await attempt(run)).error))}
      />
    </>
  );
}

export const RemoveMember = ({
  groupId,
  userId,
  name,
}: {
  groupId: string;
  userId: string;
  name: string;
}) => (
  <Danger
    text="外す"
    title={`${name}を外す`}
    body={`${name}はこのグループを見られなくなり、${name}が共有したレシピもグループから外れます。これまでの招待リンクは使えなくなります。`}
    action="外す"
    run={() => removeMember(groupId, userId)}
  />
);
export const LeaveGroup = ({ groupId, userId }: { groupId: string; userId: string }) => (
  <Danger
    text="グループから抜ける"
    title="グループから抜ける"
    body="このグループのレシピを見られなくなり、あなたが共有したレシピもグループから外れます。もう一度入るには、新しい招待が必要です。"
    action="抜ける"
    run={() => removeMember(groupId, userId)}
  />
);
export const DeleteGroup = ({ groupId, name }: { groupId: string; name: string }) => (
  <Danger
    text="グループを削除"
    title="グループを削除"
    body={`「${name}」を削除します。メンバーは共有されたレシピを見られなくなります。レシピそのものは、書いた人のところに残ります。元には戻せません。`}
    action="削除する"
    run={() => deleteGroup(groupId)}
  />
);
