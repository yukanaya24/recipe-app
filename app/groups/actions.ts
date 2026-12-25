"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { fail, isLimit, LOGIN_AGAIN, type Result } from "@/lib/fail";
import { color, groupName, id as idInput, inviteToken, mate } from "@/lib/input";
import { createClient, getUserId } from "@/lib/supabase/server";

const FAILED = "変更できませんでした。もう一度お試しください";
const settings = z.object({ name: groupName, mate, color });
const CHECK = "グループ名を、1〜50文字で入れてください";

export async function createGroup(_: Result, form: FormData): Promise<Result> {
  if (!(await getUserId())) return { error: LOGIN_AGAIN };
  const input = settings.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: CHECK };
  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("create_group", { p_name: input.data.name });
  if (error)
    return fail(
      "group create",
      error,
      isLimit(error)
        ? "つくれるグループは1人20個までです。使わないグループを削除してから、もう一度お試しください"
        : "グループをつくれませんでした。もう一度お試しください",
    );
  const { error: lookError } = await supabase
    .from("groups")
    .update({ mate: input.data.mate, color: input.data.color })
    .eq("id", id);
  if (lookError) fail("group look", lookError, "");
  revalidatePath("/", "layout");
  redirect(`/groups/${id}`);
}

export async function updateGroup(id: string, _: Result, form: FormData): Promise<Result> {
  if (!(await getUserId())) return { error: LOGIN_AGAIN };
  const input = settings.safeParse(Object.fromEntries(form));
  if (!idInput.safeParse(id).success || !input.success) return { error: CHECK };
  const { data, error } = await (await createClient())
    .from("groups")
    .update(input.data)
    .eq("id", id)
    .select("id");
  if (error || !data.length) return fail("group update", error, FAILED);
  revalidatePath("/", "layout");
  return {};
}

export async function deleteGroup(id: string): Promise<Result> {
  if (!(await getUserId())) return { error: LOGIN_AGAIN };
  if (!idInput.safeParse(id).success) return { error: FAILED };
  const { data, error } = await (await createClient()).from("groups").delete().eq("id", id).select("id");
  if (error || !data.length) return fail("group delete", error, FAILED);
  revalidatePath("/", "layout");
  redirect("/groups");
}

/** 退会(自分)と除名(オーナーが他の人を外す)。どちらができるかはRLSが決める。招待はDBが同時にすべて消す */
export async function removeMember(groupId: string, userId: string): Promise<Result> {
  const me = await getUserId();
  if (!me) return { error: LOGIN_AGAIN };
  if (!idInput.safeParse(groupId).success || !idInput.safeParse(userId).success) return { error: FAILED };
  const { error, count } = await (await createClient())
    .from("group_members")
    .delete({ count: "exact" })
    .eq("group_id", groupId)
    .eq("user_id", userId);
  if (error || !count) return fail("member remove", error, FAILED);
  revalidatePath("/", "layout");
  if (userId === me) redirect("/groups");
  return {};
}

export async function createInvite(groupId: string): Promise<{ error: string } | { token: string }> {
  if (!(await getUserId())) return { error: LOGIN_AGAIN };
  const message = "招待リンクをつくれませんでした。もう一度お試しください";
  if (!idInput.safeParse(groupId).success) return { error: message };
  const { data, error } = await (await createClient()).rpc("create_group_invite", { p_group_id: groupId });
  if (error)
    return fail(
      "invite create",
      error,
      isLimit(error)
        ? "使える招待リンクが30件あります。前につくったリンクを送るか、すべて無効にしてからお試しください"
        : message,
    );
  return { token: data as string };
}

/** 招待をすべて無効にする。消せるのはオーナーだけ(RLSが決める) */
export async function revokeInvites(groupId: string): Promise<Result> {
  if (!(await getUserId())) return { error: LOGIN_AGAIN };
  const message = "招待リンクを無効にできませんでした。もう一度お試しください";
  if (!idInput.safeParse(groupId).success) return { error: message };
  const { error } = await (await createClient()).from("group_invites").delete().eq("group_id", groupId);
  return error ? fail("invite revoke", error, message) : {};
}

export async function joinGroup(token: string, _: Result): Promise<Result> {
  if (!(await getUserId())) return { error: LOGIN_AGAIN };
  const message =
    "参加できませんでした。招待の期限が切れているかもしれません。オーナーに新しいリンクを頼んでください";
  if (!inviteToken.safeParse(token).success) return { error: message };
  const { data: id, error } = await (await createClient()).rpc("join_group", { p_token: token });
  if (error) return fail("group join", error, message);
  revalidatePath("/", "layout");
  redirect(`/groups/${id}?joined=1`);
}
