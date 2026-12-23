# おすそわけ

家のレシピを書きとめて、家族や友人とだけ分けあうWebアプリです。台所でスマホを見ながら使うことを中心に作っています。

材料に「にんじん」と書くと、足の生えたにんじんが歩いてきて、そのレシピの顔になります。

<p>
  <img src="docs/design/01-recipes.png" width="240" align="top" alt="レシピ一覧の画面の見本">
  <img src="docs/design/04-group.png" width="240" align="top" alt="グループの画面の見本">
  <img src="docs/design/06-invite.png" width="240" align="top" alt="招待の画面の見本">
</p>

画像はデザインの見本です。登場する人やレシピは架空のものです。

## できること

- **レシピを書く**: 写真、材料、作り方、人数、調理時間を残し、料理名や材料で探せます。
- **URLから取り込む**: レシピサイトのURLを貼ると、材料や作り方を下書きに入れます。確認して直してから保存します。読み取れないサイトでは、手で入力します。
- **グループで分けあう**: 家族用と友人用のように、いくつでも別々に作れます。入れるのは招待リンクを受け取った人だけです。
- **公開リンクで見せる**: リンクを知っている人は、ログインなしで見られます。いつでもオフにできます。

## 誰に見えるか

書いたレシピは、最初は自分だけに見えます。見せる相手は、レシピごとに選びます。

| 共有のしかた | 見える人 | ログイン |
|---|---|---|
| 共有しない | 自分だけ | 必要 |
| グループに共有 | 選んだグループのメンバー | 必要 |
| 公開リンク | リンクを知っている人全員 | 不要 |

グループどうしは互いに見えません。編集と削除ができるのは、レシピを書いた本人だけです。

## 使っている技術

| 役割 | 技術 |
|---|---|
| 画面とサーバー | Next.js 16、React 19、TypeScript 7 |
| 見た目 | Tailwind CSS 4 |
| ログイン、データ、写真 | Supabase |
| 入力の検査 | zod 4 |
| テストと書式 | Vitest 5、Biome 2 |
| 公開先 | Vercel（東京） |

## 動かしかた

Node.js 26、pnpm 12、Supabaseのプロジェクトが必要です。

### 1. 部品を入れる

```sh
git clone https://github.com/yukanaya24/recipe-app.git
cd recipe-app
pnpm install
cp .env.example .env.local
```

### 2. 接続先を書く

`.env.local` に、自分のSupabaseプロジェクトの値を入れます。

| 名前 | 値 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | プロジェクトのURL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_` で始まる鍵 |
| `SUPABASE_SECRET_KEY` | `sb_secret_` で始まる鍵 |

`SUPABASE_SECRET_KEY` は全員のデータを読める鍵です。`.env.local` と公開先の環境変数だけに置き、コミットしないでください。

### 3. Supabaseを準備する

Authenticationのメールの設定で、次の2つを変えます。

- **Confirm email** をオフにする。標準のメール送信は、プロジェクトのチームの人にしか届かないためです。オフの間は、メールアドレスの持ち主かどうかを確かめずに登録できます。
- パスワードの最低文字数を10にする。

続けて、テーブルと権限を作ります。`--remote` を付けないと、送り先が自分のPCになります。

```sh
pnpm dlx supabase@3 login
pnpm dlx supabase@3 link
pnpm dlx supabase@3 db push --remote
```

### 4. 起動する

```sh
pnpm dev
```

http://localhost:3000 を開きます。

## 検査

```sh
pnpm check
```

書式、型、テスト、本番用のビルドをまとめて確かめます。

閲覧の権限は、データベースの中で別に確かめます。SupabaseのSQL Editorに `supabase/tests/permissions_test.sql` の全文を貼って実行し、「全項目OK」と出れば合格です。確認画面では **Run without RLS** を選びます。テスト用のデータは、最後にすべて取り消されます。

## 公開する

1. Vercelでこのリポジトリを取り込み、`.env.local` と同じ3つの環境変数を登録してデプロイする
2. SupabaseのAuthenticationで、**Site URL** を公開されたURLに変える

## 安全のために

- 閲覧と編集の権限は、データベースの行単位の権限（RLS）で守っています。
- 写真は非公開の場所に置き、見る人の権限を確かめてから渡します。
- 写真は送る前に縮小し、撮影場所などの情報を消します。
- URLの取り込みでは、内部ネットワークへの接続を防ぎ、読み込む時間と大きさに上限を設けています。

## フォルダ

| 場所 | 中身 |
|---|---|
| `app/` | 画面とAPI |
| `components/` | 画面の部品 |
| `lib/` | 具材の割り当て、URLの取り込み、Supabaseへの接続 |
| `public/mates/` | 具材18人の絵 |
| `supabase/` | テーブルと権限、そのテスト |
| `docs/` | デザインの決まりと見本 |

デザインの決まりは [docs/DESIGN.md](docs/DESIGN.md) にまとめています。

## 使用している素材

- 書体: [Mochiy Pop One](https://github.com/fontdasu/Mochiypop)（SIL Open Font License 1.1）
- 見本のコーヒーの写真: Rachel Michetti（CC0）
