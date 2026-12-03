/**
 * 新グッズ情報の自動取り込みCLI。
 *
 *   npm run ingest:goods                       # 設定した取り込み元から取得して goods.json を更新
 *   npm run ingest:goods -- --dry-run          # 取得だけして差分を表示（書き込まない）
 *   npm run ingest:goods -- --source tdr-merchandise
 *   npm run ingest:goods -- --file page.html --source tdr-merchandise --dry-run
 *                                              # 保存したHTMLでセレクタを検証する
 *
 * 取得時は robots.txt を確認し、拒否されているパスは取りに行かない。
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseGoodsPage, type GoodsSourceConfig } from "@/lib/ingest/goods-parser";
import { mergeGoods } from "@/lib/ingest/merge";
import { fetchRobots, isAllowed } from "@/lib/ingest/robots";
import sourcesJson from "@/lib/ingest/sources.json";
import type { GoodsItem } from "@/lib/types";

const GOODS_PATH = resolve("src/lib/data/goods.json");
/** 連続アクセスを避けるための待ち時間 */
const REQUEST_INTERVAL_MS = 2000;

interface SourceEntry extends GoodsSourceConfig {
  enabled?: boolean;
  verified?: boolean;
  note?: string;
}

function flag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

function option(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

const dryRun = flag("dry-run");
const only = option("source");
const localFile = option("file");
const userAgent = sourcesJson._meta.userAgent;

const sources = (sourcesJson.sources as SourceEntry[]).filter(
  (source) => (only ? source.id === only : source.enabled !== false),
);

if (sources.length === 0) {
  console.error(only ? `取り込み元 "${only}" が見つかりません` : "有効な取り込み元がありません");
  process.exit(1);
}

async function loadHtml(source: SourceEntry): Promise<string | null> {
  if (localFile) return readFileSync(resolve(localFile), "utf8");

  const target = new URL(source.url);
  const robots = await fetchRobots(target.origin, userAgent);
  if (!isAllowed(robots, userAgent, target.pathname)) {
    console.warn(`  robots.txt により ${target.pathname} の取得が拒否されています。スキップします。`);
    return null;
  }

  const res = await fetch(source.url, {
    headers: { "user-agent": userAgent, "accept-language": "ja" },
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.text();
}

const collected: GoodsItem[] = [];
const usedSourceIds: string[] = [];

for (const [index, source] of sources.entries()) {
  console.log(`\n[${source.id}] ${source.label}`);
  if (source.verified === false) {
    console.log("  ※ セレクタ未検証の取り込み元です。0件の場合は sources.json のセレクタを見直してください。");
  }

  try {
    if (index > 0 && !localFile) {
      await new Promise((done) => setTimeout(done, REQUEST_INTERVAL_MS));
    }
    const html = await loadHtml(source);
    if (html === null) continue;

    const items = parseGoodsPage(html, source);
    usedSourceIds.push(source.id);
    collected.push(...items);
    console.log(`  ${items.length}件を取得しました`);
    for (const item of items.slice(0, 5)) {
      console.log(`    - ${item.name} / ${item.price ?? "価格不明"} / ${item.releaseDate}`);
    }
  } catch (error) {
    console.error(`  取得に失敗しました: ${(error as Error).message}`);
    process.exitCode = 1;
  }
}

const dataset = JSON.parse(readFileSync(GOODS_PATH, "utf8")) as {
  _meta: Record<string, unknown>;
  goods: GoodsItem[];
};

const result = mergeGoods(dataset.goods, collected, usedSourceIds);

console.log(
  `\n新規 ${result.added.length}件 / 更新 ${result.updated.length}件 / 掲載終了 ${result.removed.length}件`,
);
for (const item of result.added) console.log(`  + ${item.name}`);
for (const item of result.updated) console.log(`  ~ ${item.name}`);
for (const item of result.removed) console.log(`  - ${item.name}`);

if (dryRun) {
  console.log("\n--dry-run のため goods.json は更新していません");
} else if (result.added.length || result.updated.length || result.removed.length) {
  dataset.goods = result.goods;
  dataset._meta = { ...dataset._meta, curatedAt: new Date().toISOString().slice(0, 10) };
  writeFileSync(GOODS_PATH, `${JSON.stringify(dataset, null, 2)}\n`);
  console.log(`\n${GOODS_PATH} を更新しました`);
} else {
  console.log("\n差分はありませんでした");
}
