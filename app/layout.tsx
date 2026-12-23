import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "おすそわけ", template: "%s｜おすそわけ" },
  description: "家のレシピを書きとめて、家族や友人と分けあう",
};
export const viewport: Viewport = { themeColor: "#ffeda3", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection(); // CSPのnonceは表示のたびに変わるため、毎回サーバーで描画する
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
