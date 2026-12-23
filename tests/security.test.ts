import { createServer } from "node:http";
import { MockAgent } from "undici";
import { describe, expect, it } from "vitest";
import { checkUrl, fetchHtml, ImportError, isPublicIp } from "@/lib/import/safe-fetch";
import { isPhotoName, photoUrl } from "@/lib/photo";
import { safeNext } from "@/lib/safe-next";

describe("URL取り込み: 内部への接続を防ぐ", () => {
  it.each([
    "127.0.0.1",
    "10.0.0.1",
    "172.16.3.4",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "::1",
    "::",
    "fe80::1",
    "fc00::1",
    "::ffff:127.0.0.1",
    "::ffff:a9fe:a9fe",
    "64:ff9b::7f00:1",
    "2002:7f00:1::",
    "224.0.0.1",
    "255.255.255.255",
    "x",
  ])("%s は拒否", (ip) => expect(isPublicIp(ip)).toBe(false));
  it.each(["8.8.8.8", "2606:4700:4700::1111"])("%s は許可", (ip) => expect(isPublicIp(ip)).toBe(true));
  it.each([
    "file:///etc/passwd",
    "ftp://a.jp/",
    "http://u:p@a.jp/",
    "http://a.jp:22/",
    "http://127.0.0.1/",
    "http://2130706433/",
    "http://0x7f.1/",
    "http://[::1]/",
    "http://[::ffff:127.0.0.1]/",
    "なし",
  ])("%s は拒否", (u) => expect(() => checkUrl(u)).toThrow(ImportError));

  it("内部IPを返すドメインに接続しない", async () => {
    let hits = 0;
    const server = createServer((_, res) => {
      hits++;
      res.end("secret");
    });
    await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
    const lookup = ((_h: string, _o: object, cb: (e: null, a: object[]) => void) =>
      cb(null, [
        { address: "8.8.8.8", family: 4 },
        { address: "127.0.0.1", family: 4 },
      ])) as never;
    await expect(fetchHtml("http://evil.test/", { lookup })).rejects.toThrow("このURLは読み取れません");
    await expect(fetchHtml("http://localhost/")).rejects.toThrow("このURLは読み取れません");
    expect(hits).toBe(0);
    server.close();
  });

  const mock = () => {
    const m = new MockAgent();
    m.disableNetConnect();
    return m;
  };
  const html = { headers: { "content-type": "text/html; charset=utf-8" } };
  it("普通のページは読める", async () => {
    const m = mock();
    m.get("https://a.test").intercept({ path: "/x" }).reply(200, "<p>カレー</p>", html);
    expect((await fetchHtml("https://a.test/x", { dispatcher: m })).html).toBe("<p>カレー</p>");
  });
  it("転送先が内部なら止める", async () => {
    const m = mock();
    m.get("https://a.test")
      .intercept({ path: "/" })
      .reply(302, "", { headers: { location: "http://169.254.169.254/latest" } });
    await expect(fetchHtml("https://a.test/", { dispatcher: m })).rejects.toThrow("このURLは読み取れません");
  });
  it("転送の繰り返しを止める", async () => {
    const m = mock();
    m.get("https://a.test")
      .intercept({ path: "/" })
      .reply(302, "", { headers: { location: "/" } })
      .persist();
    await expect(fetchHtml("https://a.test/", { dispatcher: m })).rejects.toThrow("転送が多すぎ");
  });
  it("大きすぎるページとHTML以外を断る", async () => {
    const m = mock();
    m.get("https://a.test")
      .intercept({ path: "/big" })
      .reply(200, "x".repeat(2 * 1024 * 1024 + 1), html);
    m.get("https://a.test")
      .intercept({ path: "/pdf" })
      .reply(200, "x", { headers: { "content-type": "application/pdf" } });
    await expect(fetchHtml("https://a.test/big", { dispatcher: m })).rejects.toThrow("大きすぎ");
    await expect(fetchHtml("https://a.test/pdf", { dispatcher: m })).rejects.toThrow(ImportError);
  });
});

it("ログイン後の戻り先は自サイト内だけ", () => {
  for (const bad of [
    null,
    "",
    "https://evil.test",
    "//evil.test",
    "/\\evil.test",
    "/\t/evil.test",
    "javascript:alert(1)",
    "/.//evil.test",
  ])
    expect(safeNext(bad)).toBe("/recipes");
  expect(safeNext("/invite/abc?x=1")).toBe("/invite/abc?x=1");
});

it("写真URL", () => {
  const f = "0b0f7c1e-1111-4222-8333-444455556666";
  expect(photoUrl(`u/r/${f}.jpg`, "s")).toBe(`/photo/r/${f}-s.jpg`);
  expect(isPhotoName(`${f}-s.jpg`)).toBe(true);
  for (const bad of ["../x.jpg", "x.png", `${f}.jpg/..`]) expect(isPhotoName(bad)).toBe(false);
});
