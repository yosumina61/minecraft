import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  extractJsonLdProducts,
  goodsId,
  inferCategory,
  parseGoodsPage,
  parseJapaneseDate,
  parsePrice,
  type GoodsSourceConfig,
} from "./goods-parser";

const fixture = (name: string) =>
  readFileSync(join(import.meta.dirname, "__fixtures__", name), "utf8");

const CONFIG: GoodsSourceConfig = {
  id: "test",
  label: "テスト",
  url: "https://www.example.com/merchandise/",
  itemSelector: ".goods-item",
  fields: {
    name: ".goods-name",
    price: ".goods-price",
    releaseDate: ".goods-date",
    description: ".goods-text",
    shop: ".goods-shop",
    image: "img",
    link: "a",
  },
  defaults: { parks: ["tdl"], onlineAvailable: false },
};

const REFERENCE = new Date("2026-08-29T12:00:00+09:00");

describe("parsePrice", () => {
  it("記号や単位が混じった価格表記から数値を取り出す", () => {
    expect(parsePrice("￥2,800（税込）")).toBe(2800);
    expect(parsePrice("1,800円")).toBe(1800);
    expect(parsePrice("5500")).toBe(5500);
    expect(parsePrice(2400)).toBe(2400);
  });

  it("全角数字も扱える", () => {
    expect(parsePrice("￥３，２００")).toBe(3200);
  });

  it("数値がなければ null", () => {
    expect(parsePrice("価格未定")).toBeNull();
    expect(parsePrice(undefined)).toBeNull();
  });
});

describe("parseJapaneseDate", () => {
  it("年月日の表記をISO形式にする", () => {
    expect(parseJapaneseDate("2026年9月15日（火）発売", REFERENCE)).toBe("2026-09-15");
    expect(parseJapaneseDate("2026-11-10", REFERENCE)).toBe("2026-11-10");
    expect(parseJapaneseDate("2026/9/1", REFERENCE)).toBe("2026-09-01");
  });

  it("年のない表記は基準日の年とみなす", () => {
    expect(parseJapaneseDate("10月1日発売", REFERENCE)).toBe("2026-10-01");
  });

  it("3か月以上前の月日は翌年と解釈する", () => {
    // 基準は8月。1月の表記は来年1月とみなす
    expect(parseJapaneseDate("1月10日", REFERENCE)).toBe("2027-01-10");
    // 直前の月（7月）は今年のまま
    expect(parseJapaneseDate("7月10日", REFERENCE)).toBe("2026-07-10");
  });

  it("日付が読み取れなければ null", () => {
    expect(parseJapaneseDate("近日発売", REFERENCE)).toBeNull();
    expect(parseJapaneseDate(undefined, REFERENCE)).toBeNull();
  });
});

describe("inferCategory", () => {
  it("商品名からカテゴリを推定する", () => {
    expect(inferCategory("ハロウィーン ミッキー ぬいぐるみ")).toBe("plush");
    expect(inferCategory("ハロウィーン カチューシャ")).toBe("fashion");
    expect(inferCategory("ダッフィー キーホルダー")).toBe("accessory");
    expect(inferCategory("クリスマス タンブラー")).toBe("homeware");
    expect(inferCategory("スーベニアクッキー")).toBe("sweets");
  });

  it("判断できなければ既定値を返す", () => {
    expect(inferCategory("謎のアイテム")).toBe("other");
    expect(inferCategory("謎のアイテム", "plush")).toBe("plush");
  });
});

describe("goodsId", () => {
  it("同じ取り込み元・同じ商品名なら毎回同じIDになる", () => {
    expect(goodsId("test", "ぬいぐるみ")).toBe(goodsId("test", "ぬいぐるみ"));
  });

  it("取り込み元や商品名が違えば別のIDになる", () => {
    expect(goodsId("test", "A")).not.toBe(goodsId("test", "B"));
    expect(goodsId("test", "A")).not.toBe(goodsId("other", "A"));
  });
});

describe("extractJsonLdProducts", () => {
  it("@graph の中の Product を拾い、壊れたJSON-LDは無視する", () => {
    const products = extractJsonLdProducts(fixture("jsonld.html"));
    expect(products.map((p) => p.name)).toEqual([
      "ハロウィーン ミッキー ぬいぐるみ",
      "クリスマス タンブラー",
    ]);
  });

  it("@type が配列の Product も拾う", () => {
    const products = extractJsonLdProducts(fixture("jsonld.html"));
    expect(products[1].price).toBe(2400);
  });
});

describe("parseGoodsPage", () => {
  it("JSON-LD からグッズを組み立てる", () => {
    const items = parseGoodsPage(fixture("jsonld.html"), CONFIG, { reference: REFERENCE });

    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      name: "ハロウィーン ミッキー ぬいぐるみ",
      price: 5500,
      releaseDate: "2026-09-15",
      category: "plush",
      parks: ["tdl"],
      source: "test",
    });
    // 相対URLは取り込み元URLを基準に絶対URLへ
    expect(items[0].url).toBe("https://www.example.com/merchandise/item/1001/");
    expect(items[0].imageUrl).toBe("https://www.example.com/img/plush.jpg");
  });

  it("CSSセレクタで一覧から取り込む", () => {
    const items = parseGoodsPage(fixture("list.html"), CONFIG, { reference: REFERENCE });

    expect(items.map((i) => i.name)).toEqual(["ハロウィーン カチューシャ", "ダッフィー キーホルダー"]);
    expect(items[0]).toMatchObject({
      price: 2800,
      releaseDate: "2026-09-15",
      category: "fashion",
      shops: ["グランドエンポーリアム"],
    });
    expect(items[1].releaseDate).toBe("2026-10-01");
  });

  it("絶対URLはそのまま使う", () => {
    const items = parseGoodsPage(fixture("list.html"), CONFIG, { reference: REFERENCE });
    expect(items[1].url).toBe("https://www.example.com/merchandise/item/2002/");
  });

  it("商品名がない項目は取り込まない", () => {
    const items = parseGoodsPage(fixture("list.html"), CONFIG, { reference: REFERENCE });
    expect(items.some((i) => i.name === "")).toBe(false);
    expect(items).toHaveLength(2);
  });

  it("価格も発売日も取れない項目は取り込まない", () => {
    const items = parseGoodsPage(fixture("list.html"), CONFIG, { reference: REFERENCE });
    expect(items.some((i) => i.name === "発売日も価格も未定のアイテム")).toBe(false);
  });

  it("セレクタが何にも当たらなければ空になる", () => {
    const items = parseGoodsPage("<html><body><p>なにもない</p></body></html>", CONFIG);
    expect(items).toEqual([]);
  });

  it("itemSelector がなくてもJSON-LDだけで取り込める", () => {
    const { itemSelector: _omitted, ...jsonLdOnly } = CONFIG;
    const items = parseGoodsPage(fixture("jsonld.html"), jsonLdOnly, { reference: REFERENCE });
    expect(items).toHaveLength(2);
  });

  it("再実行しても同じIDになる", () => {
    const first = parseGoodsPage(fixture("list.html"), CONFIG, { reference: REFERENCE });
    const second = parseGoodsPage(fixture("list.html"), CONFIG, { reference: REFERENCE });
    expect(first.map((i) => i.id)).toEqual(second.map((i) => i.id));
  });
});
