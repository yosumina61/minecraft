/**
 * 新グッズ情報の取り込み（HTML → GoodsItem）。
 *
 * 取り込み元ごとにHTMLの構造が違うので、抽出方法は2段構えにしてある。
 *
 *  1. JSON-LD (schema.org の Product) があればそれを使う。構造が安定していて壊れにくい。
 *  2. なければ設定ファイルのCSSセレクタで拾う。セレクタは sources.json 側に書くので、
 *     ページの改修にコード変更なしで追従できる。
 *
 * 値の正規化（価格・日付・カテゴリ）はどちらの経路でも共通で通す。
 */
import * as cheerio from "cheerio";
import type { GoodsCategory, GoodsItem, ParkId } from "../types";

export interface GoodsSourceConfig {
  /** 取り込み元の識別子。生成するグッズIDの接頭辞になる */
  id: string;
  label: string;
  url: string;
  /** 一覧の1件を選ぶセレクタ。省略するとJSON-LDだけを見る */
  itemSelector?: string;
  /** itemSelector の中での各項目のセレクタ */
  fields?: Partial<Record<"name" | "price" | "releaseDate" | "description" | "image" | "link" | "shop", string>>;
  /** ページから読み取れない項目の既定値 */
  defaults?: {
    parks?: (ParkId | "resort")[];
    category?: GoodsCategory;
    eventId?: string;
    onlineAvailable?: boolean;
  };
}

/** カテゴリ推定に使うキーワード。上から順に判定する */
const CATEGORY_KEYWORDS: [GoodsCategory, RegExp][] = [
  ["plush", /ぬいぐるみ|ぬいば|プラッシュ|ペットカーニバル/],
  ["fashion", /カチューシャ|Tシャツ|パーカー|キャップ|ハット|アパレル|ヘアバンド|コスチューム|帽子/i],
  ["sweets", /チョコ|クッキー|キャンディ|お菓子|スーベニア|ポップコーン|ドリンク|グミ|缶入り/],
  ["homeware", /マグ|タンブラー|オーナメント|クッション|タオル|食器|プレート|ボトル|ブランケット/],
  ["accessory", /キーホルダー|キーチェーン|ポーチ|バッグ|チャーム|ストラップ|スマホ|ファン|ミラー|パスケース/],
];

export function inferCategory(text: string, fallback: GoodsCategory = "other"): GoodsCategory {
  for (const [category, pattern] of CATEGORY_KEYWORDS) {
    if (pattern.test(text)) return category;
  }
  return fallback;
}

/** "¥5,500（税込）" / "5,500円" / 5500 → 5500 */
export function parsePrice(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? Math.round(value) : null;
  if (typeof value !== "string") return null;
  const normalized = value.replace(/[０-９，]/g, (c) =>
    c === "，" ? "," : String.fromCharCode(c.charCodeAt(0) - 0xfee0),
  );
  const matched = normalized.match(/\d[\d,]*/);
  if (!matched) return null;
  const price = Number(matched[0].replace(/,/g, ""));
  return Number.isFinite(price) ? price : null;
}

const FULL_DATE = /(\d{4})\s*[年/-]\s*(\d{1,2})\s*[月/-]\s*(\d{1,2})/;
const MONTH_DAY = /(\d{1,2})\s*月\s*(\d{1,2})\s*日/;

function iso(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * "2026年9月15日（火）発売" のような表記を "2026-09-15" に変換する。
 * 年がない表記は、基準日から見て3か月以上前なら翌年とみなす。
 */
export function parseJapaneseDate(value: unknown, reference: Date = new Date()): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));

  const full = text.match(FULL_DATE);
  if (full) return iso(Number(full[1]), Number(full[2]), Number(full[3]));

  const md = text.match(MONTH_DAY);
  if (!md) return null;

  const month = Number(md[1]);
  const day = Number(md[2]);
  const refYear = Number(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo", year: "numeric" }).format(reference),
  );
  const candidate = iso(refYear, month, day);
  const referenceIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(reference);

  // 3か月以上前の日付は、来年の同じ日付を指していると解釈する
  const monthsBehind =
    (Number(referenceIso.slice(0, 4)) - refYear) * 12 +
    (Number(referenceIso.slice(5, 7)) - month);
  return monthsBehind >= 3 ? iso(refYear + 1, month, day) : candidate;
}

/** 取り込み元IDと商品名から安定したIDを作る（再実行しても同じIDになる） */
export function goodsId(sourceId: string, name: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < name.length; i += 1) {
    hash ^= name.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `${sourceId}-${hash.toString(36)}`;
}

interface RawItem {
  name?: string;
  price?: unknown;
  releaseDate?: unknown;
  description?: string;
  image?: string;
  url?: string;
  shop?: string;
}

function absolute(url: string | undefined, baseUrl: string): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url, baseUrl).toString();
  } catch {
    return undefined;
  }
}

/** JSON-LD から schema.org/Product を集める（@graph・配列・入れ子に対応） */
export function extractJsonLdProducts(html: string): RawItem[] {
  const $ = cheerio.load(html);
  const products: RawItem[] = [];

  $('script[type="application/ld+json"]').each((_, element) => {
    let parsed: unknown;
    try {
      parsed = JSON.parse($(element).text());
    } catch {
      return; // 壊れたJSON-LDは黙って飛ばす
    }

    const visit = (node: unknown) => {
      if (Array.isArray(node)) {
        node.forEach(visit);
        return;
      }
      if (!node || typeof node !== "object") return;
      const record = node as Record<string, unknown>;
      if (Array.isArray(record["@graph"])) record["@graph"].forEach(visit);
      if (Array.isArray(record.itemListElement)) record.itemListElement.forEach(visit);
      if (record.item) visit(record.item);

      const type = record["@type"];
      const isProduct = Array.isArray(type) ? type.includes("Product") : type === "Product";
      if (!isProduct || typeof record.name !== "string") return;

      const offers = (Array.isArray(record.offers) ? record.offers[0] : record.offers) as
        | Record<string, unknown>
        | undefined;
      const image = Array.isArray(record.image) ? record.image[0] : record.image;

      products.push({
        name: record.name,
        price: offers?.price,
        releaseDate: record.releaseDate ?? offers?.availabilityStarts,
        description: typeof record.description === "string" ? record.description : undefined,
        image: typeof image === "string" ? image : undefined,
        url: typeof record.url === "string" ? record.url : undefined,
      });
    };

    visit(parsed);
  });

  return products;
}

/** 設定のCSSセレクタで一覧から項目を拾う */
export function extractBySelectors(html: string, config: GoodsSourceConfig): RawItem[] {
  if (!config.itemSelector) return [];
  const $ = cheerio.load(html);
  const fields = config.fields ?? {};

  return $(config.itemSelector)
    .toArray()
    .map((element) => {
      const scope = $(element);
      const text = (selector: string | undefined) =>
        selector ? (scope.find(selector).first().text().trim() || undefined) : undefined;

      return {
        name: text(fields.name),
        price: text(fields.price),
        releaseDate: text(fields.releaseDate),
        description: text(fields.description),
        shop: text(fields.shop),
        image: fields.image ? scope.find(fields.image).first().attr("src") : undefined,
        url: fields.link ? scope.find(fields.link).first().attr("href") : undefined,
      } satisfies RawItem;
    });
}

export interface ParseOptions {
  /** 年のない日付を解釈するときの基準日 */
  reference?: Date;
}

/**
 * 1ページぶんのHTMLからグッズ一覧を取り出す。
 * 商品名がない・価格も発売日も取れないものは、取りこぼしではなく誤検出の可能性が高いので捨てる。
 */
export function parseGoodsPage(
  html: string,
  config: GoodsSourceConfig,
  options: ParseOptions = {},
): GoodsItem[] {
  const reference = options.reference ?? new Date();
  const defaults = config.defaults ?? {};

  const raws = [...extractJsonLdProducts(html), ...extractBySelectors(html, config)];
  const items = new Map<string, GoodsItem>();

  for (const raw of raws) {
    const name = raw.name?.replace(/\s+/g, " ").trim();
    if (!name) continue;

    const price = parsePrice(raw.price);
    const releaseDate = parseJapaneseDate(raw.releaseDate, reference);
    if (price === null && releaseDate === null) continue;

    const id = goodsId(config.id, name);
    // JSON-LD が先に入るので、同名ならセレクタ側の値で足りない項目を補う
    const previous = items.get(id);

    items.set(id, {
      id,
      name,
      price: previous?.price ?? price,
      category: inferCategory(`${name} ${raw.description ?? ""}`, defaults.category ?? "other"),
      parks: defaults.parks ?? ["tdl", "tds"],
      releaseDate: previous?.releaseDate ?? releaseDate ?? "",
      shops: raw.shop ? [raw.shop] : previous?.shops,
      description: previous?.description || raw.description?.replace(/\s+/g, " ").trim() || "",
      eventId: defaults.eventId,
      onlineAvailable: defaults.onlineAvailable,
      url: previous?.url ?? absolute(raw.url, config.url),
      imageUrl: previous?.imageUrl ?? absolute(raw.image, config.url),
      source: config.id,
    });
  }

  // 発売日が取れなかったものは一覧の並びが壊れるので落とす
  return [...items.values()].filter((item) => item.releaseDate !== "");
}
