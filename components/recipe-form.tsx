"use client";
import { useRouter } from "next/navigation";
import { type KeyboardEvent, useEffect, useRef, useState, useTransition } from "react";
import type { ImportResult } from "@/app/api/import/route";
import { saveRecipe, setPhoto } from "@/app/recipes/actions";
import { colorClass, MateGroup, MateImage } from "@/components/mate";
import { MatePicker } from "@/components/pickers";
import { Sheet } from "@/components/sheet";
import { button, field, label, narrow, StepNumber } from "@/components/ui";
import type { RecipeInput } from "@/lib/input";
import { type Color, type Mate, mateFor, matesFor } from "@/lib/mates";
import { photoUrl } from "@/lib/photo";
import type { Recipe } from "@/lib/recipes";
import { shrinkPhoto } from "@/lib/shrink-photo";

type Row = { key: number; name: string; amount: string };
type Step = { key: number; text: string };
type Photo = { full: Blob; thumb: Blob; preview: string };

let lastKey = 0;
const row = (name = "", amount = ""): Row => ({ key: ++lastKey, name, amount });
const step = (text = ""): Step => ({ key: ++lastKey, text });
const OFFLINE = "保存できませんでした。電波を確認して、もう一度お試しください";

/** 変換を決める Enter は除く。Safari は 229 でしか見分けられない */
const isEnter = (e: KeyboardEvent) => e.key === "Enter" && !e.nativeEvent.isComposing && e.keyCode !== 229;

/** 2サイズを保存してから、レシピに結びつける */
async function upload(photo: Photo, userId: string, recipeId: string): Promise<string | undefined> {
  const failed = "レシピは保存しましたが、写真を保存できませんでした。もう一度「保存する」を押してください";
  try {
    // 大きな部品なので、写真を送るときにだけ読み込む
    const { createClient } = await import("@/lib/supabase/client");
    const bucket = createClient().storage.from("recipe-images");
    const base = `${userId}/${recipeId}/${crypto.randomUUID()}`;
    const paths = [`${base}.jpg`, `${base}-s.jpg`];
    const options = { contentType: "image/jpeg" };
    const sent = await Promise.all([
      bucket.upload(`${base}.jpg`, photo.full, options),
      bucket.upload(`${base}-s.jpg`, photo.thumb, options),
    ]);
    const linked = !sent.some((r) => r.error) && !(await setPhoto(recipeId, `${base}.jpg`)).error;
    if (linked) return undefined;
    await bucket.remove(paths);
  } catch {
    // 下の文を出す
  }
  return failed;
}

export function RecipeForm({ id, recipe }: { id?: string; recipe?: Recipe }) {
  const router = useRouter();
  const [title, setTitle] = useState(recipe?.title ?? "");
  const [description, setDescription] = useState(recipe?.description ?? "");
  const [servings, setServings] = useState(String(recipe?.servings ?? ""));
  const [minutes, setMinutes] = useState(String(recipe?.cook_minutes ?? ""));
  const [sourceUrl, setSourceUrl] = useState(recipe?.source_url ?? "");
  const [rows, setRows] = useState<Row[]>(() =>
    recipe?.ingredients.length ? recipe.ingredients.map((i) => row(i.name, i.amount)) : [row(), row(), row()],
  );
  const [steps, setSteps] = useState<Step[]>(() =>
    recipe?.steps.length ? recipe.steps.map((s) => step(s)) : [step(), step()],
  );

  const auto = matesFor(title, rows);
  // 本人が選んだ具材。null なら材料から自動で決める。編集では、自動と違えば本人が選んだものとみなす。
  // 合う具材がなく1人だけのときは、DBがランダムに選んだものとみなし、材料が増えたら自動に戻す
  const [picked, setPicked] = useState<Mate[] | null>(() =>
    recipe && recipe.mates.join() !== auto.join() && (auto.length || recipe.mates.length > 1)
      ? recipe.mates
      : null,
  );
  const chosen = picked ?? auto;
  const mates = chosen.length ? chosen : (recipe?.mates ?? []);
  // 最初からいる具材は跳ねない
  const [first] = useState(mates);
  const [picking, setPicking] = useState(false);
  const color: Color = recipe?.color ?? "budou";

  const [shrinking, setShrinking] = useState(false);
  const [photo, setPhotoState] = useState<Photo | null>(null);
  const [oldPhoto, setOldPhoto] = useState(recipe?.image_path ?? null);
  const file = useRef<HTMLInputElement>(null);
  const preview = photo?.preview;
  useEffect(() => () => (preview ? URL.revokeObjectURL(preview) : undefined), [preview]);

  const [importUrl, setImportUrl] = useState("");
  const [reading, startReading] = useTransition();
  const [notice, setNotice] = useState<{ title?: string; text: string } | null>(null);
  const [importError, setImportError] = useState<string>();
  const [saving, startSaving] = useTransition();
  const [error, setError] = useState<string>();
  /** 写真だけ失敗したとき、もう一度押しても2つ目のレシピを作らないように覚えておく */
  const savedId = useRef(id ?? null);
  const list = useRef<HTMLDivElement>(null);

  const editRow = (key: number, change: Partial<Row>) =>
    setRows((now) => now.map((r) => (r.key === key ? { ...r, ...change } : r)));

  /** Enter で次の欄へ。最後の行なら1行足す。変換を決める Enter は無視する */
  function nextField(e: KeyboardEvent<HTMLInputElement>) {
    if (!isEnter(e)) return;
    e.preventDefault();
    const inputs = [...(list.current?.querySelectorAll("input") ?? [])];
    const next = inputs[inputs.indexOf(e.currentTarget) + 1];
    if (next) next.focus();
    else addRow();
  }
  // 足した行にすぐ書けるよう、表示されたら移る
  const focusKey = useRef(0);
  const focusNew = (key: number) => (el: HTMLInputElement | HTMLTextAreaElement | null) => {
    if (el && focusKey.current === key) {
      focusKey.current = 0;
      el.focus();
    }
  };
  function addRow() {
    const added = row();
    focusKey.current = added.key;
    setRows((now) => [...now, added]);
  }
  function addStep() {
    const added = step();
    focusKey.current = added.key;
    setSteps((now) => [...now, added]);
  }

  function read() {
    setImportError(undefined);
    setNotice(null);
    startReading(async () => {
      const failed = "読み取れませんでした。電波を確認して、もう一度お試しください";
      let draft: ImportResult;
      try {
        const res = await fetch("/api/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: importUrl }),
        });
        // ログインが切れていると、ログイン画面へ転送される
        if (res.redirected) return setImportError("ログインが切れました。もう一度ログインしてください");
        const body = (await res.json()) as ImportResult | { error: string };
        if ("error" in body) return setImportError(body.error);
        draft = body;
      } catch {
        return setImportError(failed);
      }
      // 読み取れた項目だけを入れる。書いてあったものを空で消さない
      if (draft.title) setTitle(draft.title);
      if (draft.servings) setServings(String(draft.servings));
      if (draft.cookMinutes) setMinutes(String(draft.cookMinutes));
      if (draft.ingredients.length) setRows(draft.ingredients.map((i) => row(i.name, i.amount)));
      if (draft.steps.length) setSteps(draft.steps.map((s) => step(s)));
      setSourceUrl(draft.sourceUrl);
      const count = matesFor(draft.title, draft.ingredients).length;
      setNotice(
        draft.complete || draft.ingredients.length || draft.steps.length
          ? {
              title: count && !picked ? `${count}つの具材がやってきた！` : "読み取りました",
              text: "中身を確認して、保存してください",
            }
          : { text: "自動で読み取れませんでした。手入力で追加できます" },
      );
    });
  }

  async function choosePhoto(chosen: File | undefined) {
    if (!chosen) return;
    setError(undefined);
    setShrinking(true);
    try {
      const small = await shrinkPhoto(chosen);
      setPhotoState({ ...small, preview: URL.createObjectURL(small.full) });
    } catch {
      setError("この写真は使えませんでした。別の写真を選んでください");
    } finally {
      setShrinking(false);
    }
  }

  function save() {
    setError(undefined);
    startSaving(async () => {
      const input: RecipeInput = {
        title,
        description,
        servings,
        cookMinutes: minutes,
        ingredients: rows.map(({ name, amount }) => ({ name, amount })),
        steps: steps.map((s) => s.text),
        sourceUrl,
        mates: chosen,
      };
      let problem: string | undefined;
      try {
        const result = await saveRecipe(savedId.current, input);
        if ("error" in result) return setError(result.error);
        savedId.current = result.id;
        if (photo) problem = await upload(photo, result.userId, result.id);
        else if (recipe?.image_path && !oldPhoto) problem = (await setPhoto(result.id, null)).error;
      } catch {
        problem = OFFLINE;
      }
      if (problem) return setError(problem);
      router.replace(`/recipes/${savedId.current}?saved=1`);
    });
  }

  const shown = preview ?? (oldPhoto ? photoUrl(oldPhoto) : null);
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="pb-28"
      >
        {!recipe && (
          <div className="bg-anzu">
            <div className={`${narrow} flex flex-col gap-2 pb-5`}>
              <label htmlFor="import-url" className="text-[14px]">
                レシピのURLから読み取る
              </label>
              <span className="flex gap-2">
                <input
                  id="import-url"
                  inputMode="url"
                  autoComplete="off"
                  placeholder="https://"
                  value={importUrl}
                  onChange={(e) => setImportUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (isEnter(e)) {
                      e.preventDefault();
                      if (importUrl.trim() && !reading) read();
                    }
                  }}
                  className="h-[52px] min-w-0 flex-1 rounded-pill bg-white px-[18px] text-[16px]"
                />
                <button
                  type="button"
                  onClick={read}
                  disabled={reading || !importUrl.trim()}
                  className={`${button.main} flex-none px-[18px]! text-[16px]!`}
                >
                  {reading ? "読み取り中" : "読み取る"}
                </button>
              </span>
              {importError && (
                <p role="alert" className="text-[14px]">
                  {importError}
                </p>
              )}
            </div>
          </div>
        )}
        {!recipe && <div aria-hidden className="frill text-anzu" />}

        <div className={`${narrow} flex flex-col gap-[26px] pt-4`}>
          <div className="flex flex-col items-center gap-1.5 text-center">
            {shown ? (
              <img
                src={shown}
                alt="選んだ写真"
                width={196}
                height={164}
                className="cut-kaku h-[164px] w-[196px] object-cover"
              />
            ) : (
              <span
                className={`flex h-[164px] w-[196px] items-end justify-center rounded-[82px_82px_40px_40px] pb-2.5 ${colorClass(color)}`}
              >
                <MateGroup mates={mates} size={118} hop={mates.filter((m) => !first.includes(m))} />
              </span>
            )}
            <div role="status" className="mt-1.5">
              {notice?.title && <p className="font-display text-[17px] leading-[1.5]">{notice.title}</p>}
              {notice && <p className="text-[14px] text-azuki-soft">{notice.text}</p>}
            </div>
            {!notice && !shown && mates.length === 0 && (
              <p className="text-[14px] text-azuki-soft">材料を書くと、合う具材がここに来ます</p>
            )}
            <div className="flex flex-wrap justify-center gap-2.5 pt-2">
              <button type="button" onClick={() => file.current?.click()} className={button.subSmall}>
                {shown ? "写真を変える" : "写真を選ぶ"}
              </button>
              {shown ? (
                <button
                  type="button"
                  onClick={() => (photo ? setPhotoState(null) : setOldPhoto(null))}
                  className={button.subSmall}
                >
                  写真を外す
                </button>
              ) : (
                <button type="button" onClick={() => setPicking(true)} className={button.subSmall}>
                  具材を変える
                </button>
              )}
              <input
                ref={file}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  void choosePhoto(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>
          </div>

          <label className={label}>
            料理名
            <input
              required
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={`${field} text-azuki`}
            />
          </label>
          <div className="flex gap-4">
            <label className={`${label} max-w-[110px]`}>
              何人分
              <input
                inputMode="numeric"
                maxLength={3}
                value={servings}
                onChange={(e) => setServings(e.target.value)}
                className={`${field} text-azuki`}
              />
            </label>
            <label className={`${label} max-w-[110px]`}>
              時間（分）
              <input
                inputMode="numeric"
                maxLength={5}
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                className={`${field} text-azuki`}
              />
            </label>
          </div>

          <section className="flex flex-col gap-2.5">
            <h2 className="text-[20px]">材料</h2>
            <div ref={list} className="flex flex-col gap-2.5">
              {rows.map((r, i) => {
                const mate = mateFor(r.name);
                return (
                  <div key={r.key} className="flex items-center gap-2">
                    <span className="w-[38px] flex-none">{mate && <MateImage mate={mate} size={38} />}</span>
                    <input
                      ref={focusNew(r.key)}
                      aria-label={`材料${i + 1}`}
                      maxLength={100}
                      value={r.name}
                      onChange={(e) => editRow(r.key, { name: e.target.value })}
                      onKeyDown={nextField}
                      className="h-[50px] min-w-0 flex-1 rounded-field bg-milk px-4 text-[17px]"
                    />
                    <input
                      aria-label={`分量${i + 1}`}
                      maxLength={50}
                      value={r.amount}
                      onChange={(e) => editRow(r.key, { amount: e.target.value })}
                      onKeyDown={nextField}
                      className="h-[50px] w-[108px] flex-none rounded-field bg-milk px-3.5 text-right font-display text-[16px]"
                    />
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              onClick={addRow}
              className={`${button.text} ml-[46px] min-h-12! self-start text-[16px]!`}
            >
              ＋ 材料を足す
            </button>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="text-[20px]">作り方</h2>
            {steps.map((s, i) => (
              <div key={s.key} className="flex items-start gap-2">
                <StepNumber index={i} />
                <textarea
                  ref={focusNew(s.key)}
                  aria-label={`手順${i + 1}`}
                  rows={2}
                  maxLength={2000}
                  value={s.text}
                  onChange={(e) =>
                    setSteps((now) => now.map((x) => (x.key === s.key ? { ...x, text: e.target.value } : x)))
                  }
                  className="field-sizing-content min-h-[76px] min-w-0 flex-1 resize-none rounded-field bg-milk px-4 py-3 text-[17px] leading-[1.6]"
                />
              </div>
            ))}
            <button
              type="button"
              onClick={addStep}
              className={`${button.text} ml-14 min-h-12! self-start text-[16px]!`}
            >
              ＋ 手順を足す
            </button>
            <p className="text-[13px] text-azuki-soft">空のままの行は保存されません</p>
          </section>

          <label className={label}>
            説明
            <textarea
              rows={3}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="field-sizing-content min-h-[100px] resize-none rounded-field bg-milk px-[18px] py-3 text-[16px] text-azuki"
            />
          </label>
          <label className={label}>
            元のURL
            <input
              type="url"
              inputMode="url"
              maxLength={2000}
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              className="h-[52px] rounded-field bg-milk px-[18px] text-[16px] text-azuki"
            />
          </label>
        </div>

        <div className="fixed inset-x-0 bottom-0 z-10 border-line border-t-2 bg-white pt-3.5 pb-[max(28px,env(safe-area-inset-bottom))]">
          <div className={`${narrow} flex flex-col gap-2`}>
            {error && (
              <p role="alert" className="text-[14px] text-berry">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={saving || reading || shrinking}
              className={`${button.main} w-full`}
            >
              {saving ? "保存しています" : shrinking ? "写真を準備しています" : "保存する"}
            </button>
          </div>
        </div>
      </form>
      {/* form の外に置く。中だと Enter でレシピが保存されてしまう */}
      <Sheet open={picking} onClose={() => setPicking(false)} title="具材を変える">
        <p>1〜3人を選べます。最初に選んだ具材が、まんなかに立ちます。</p>
        <MatePicker
          legend="レシピの顔"
          selected={mates}
          onToggle={(m) => {
            const next = mates.includes(m) ? mates.filter((x) => x !== m) : [...mates, m];
            // 0人にはできない。最後の1人は外さない
            if (next.length) setPicked(next);
          }}
        />
        {picked && auto.length > 0 && (
          <button type="button" onClick={() => setPicked(null)} className={`${button.text} self-start`}>
            材料に合わせて選びなおす
          </button>
        )}
        <button type="button" onClick={() => setPicking(false)} className={button.sub}>
          決める
        </button>
      </Sheet>
    </>
  );
}
