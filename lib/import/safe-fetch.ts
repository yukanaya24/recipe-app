import "server-only";
import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import ipaddr from "ipaddr.js";
import { Agent, request } from "undici";

export class ImportError extends Error {}

const TIMEOUT = 8_000;
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 3;

/** インターネット上の普通のIPだけを許す。内部向け・予約済みはすべて拒否 */
export function isPublicIp(ip: string): boolean {
  try {
    return ipaddr.process(ip).range() === "unicast";
  } catch {
    return false;
  }
}

export function checkUrl(value: string | URL): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ImportError("URLの形が正しくありません");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const okPort = url.port === "" || url.port === "80" || url.port === "443";
  if (!/^https?:$/.test(url.protocol) || url.username || url.password || !okPort)
    throw new ImportError("このURLは読み取れません");
  if (ipaddr.isValid(host) && !isPublicIp(host)) throw new ImportError("このURLは読み取れません");
  return url;
}

type Lookup = typeof dnsLookup;
/** 名前解決の結果を検査し、検査したIPにだけ接続させる */
const guardedAgent = (lookup: Lookup) =>
  new Agent({
    connect: {
      lookup: (host, options, done) =>
        lookup(host, { ...options, all: true }, (err, result) => {
          const list = result as unknown as LookupAddress[];
          if (err) return done(err, "", 4);
          const first = list[0];
          if (!first || !list.every((a) => isPublicIp(a.address)))
            return done(new ImportError("このURLは読み取れません"), "", 4);
          if (options.all) return (done as (e: null, a: LookupAddress[]) => void)(null, list);
          done(null, first.address, first.family);
        }),
    },
    headersTimeout: TIMEOUT,
    bodyTimeout: TIMEOUT,
    maxResponseSize: MAX_BYTES,
  });

function decode(body: Buffer, contentType: string): string {
  const head = body.subarray(0, 2048).toString("latin1");
  const name =
    /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ?? /charset=["']?([\w-]+)/i.exec(head)?.[1] ?? "utf-8";
  try {
    return new TextDecoder(name).decode(body);
  } catch {
    return new TextDecoder().decode(body);
  }
}

/** 利用者が入れたURLのHTMLを、安全に読む。dispatcher と lookup はテスト用 */
export async function fetchHtml(
  value: string,
  test: { lookup?: Lookup; dispatcher?: import("undici").Dispatcher } = {},
): Promise<{ html: string; url: string }> {
  const agent = test.dispatcher ?? guardedAgent(test.lookup ?? dnsLookup);
  const signal = AbortSignal.timeout(TIMEOUT);
  try {
    let url = checkUrl(value);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const res = await request(url, {
        dispatcher: agent,
        signal,
        headers: {
          accept: "text/html,application/xhtml+xml",
          "accept-language": "ja",
          "user-agent": "OsusowakeRecipeImport/1.0",
        },
      });
      const location = res.headers.location;
      if (res.statusCode >= 300 && res.statusCode < 400 && typeof location === "string") {
        await res.body.dump();
        url = checkUrl(new URL(location, url));
        continue;
      }
      const type = String(res.headers["content-type"] ?? "");
      if (res.statusCode !== 200 || !/^(text\/html|application\/xhtml\+xml)/i.test(type)) {
        res.body.on("error", () => {}).destroy();
        throw new ImportError("このページは読み取れませんでした");
      }
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of res.body as AsyncIterable<Buffer>) {
        size += chunk.length;
        if (size > MAX_BYTES) throw new ImportError("ページが大きすぎて読み取れませんでした");
        chunks.push(chunk);
      }
      return { html: decode(Buffer.concat(chunks), type), url: url.href };
    }
    throw new ImportError("転送が多すぎて読み取れませんでした");
  } catch (e) {
    if (e instanceof ImportError) throw e;
    throw new ImportError("このページは読み取れませんでした", { cause: e });
  } finally {
    if (!test.dispatcher) void agent.destroy();
  }
}
