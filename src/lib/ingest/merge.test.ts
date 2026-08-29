import { describe, expect, it } from "vitest";
import { mergeGoods } from "./merge";
import type { GoodsItem } from "../types";

function goods(overrides: Partial<GoodsItem> & Pick<GoodsItem, "id" | "name">): GoodsItem {
  return {
    price: 1000,
    category: "other",
    parks: ["tdl"],
    releaseDate: "2026-09-01",
    description: "",
    ...overrides,
  };
}

const NOW = new Date("2026-08-29T00:00:00Z");

describe("mergeGoods", () => {
  it("新しい項目を追加する", () => {
    const incoming = [goods({ id: "src-1", name: "新商品", source: "src" })];
    const result = mergeGoods([], incoming, ["src"], NOW);

    expect(result.added.map((i) => i.name)).toEqual(["新商品"]);
    expect(result.goods[0].ingestedAt).toBe(NOW.toISOString());
  });

  it("手入力の項目（source なし）は消さない", () => {
    const manual = goods({ id: "manual-1", name: "手入力の商品" });
    const result = mergeGoods([manual], [], ["src"], NOW);

    expect(result.goods).toEqual([manual]);
    expect(result.removed).toEqual([]);
  });

  it("手入力と同名の項目は取り込まない（手入力を正とする）", () => {
    const manual = goods({ id: "manual-1", name: "同じ名前" });
    const incoming = [goods({ id: "src-1", name: "同じ名前", price: 9999, source: "src" })];
    const result = mergeGoods([manual], incoming, ["src"], NOW);

    expect(result.goods).toHaveLength(1);
    expect(result.goods[0].price).toBe(1000);
  });

  it("掲載が終わった項目は取り込み元から取り除く", () => {
    const existing = [
      goods({ id: "src-1", name: "継続", source: "src" }),
      goods({ id: "src-2", name: "終了", source: "src" }),
    ];
    const incoming = [goods({ id: "src-1", name: "継続", source: "src" })];
    const result = mergeGoods(existing, incoming, ["src"], NOW);

    expect(result.removed.map((i) => i.name)).toEqual(["終了"]);
    expect(result.goods.map((i) => i.name)).toEqual(["継続"]);
  });

  it("今回取り込んでいない別の取り込み元のデータは残す", () => {
    const other = goods({ id: "other-1", name: "別ソースの商品", source: "other" });
    const result = mergeGoods([other], [], ["src"], NOW);

    expect(result.goods.map((i) => i.name)).toEqual(["別ソースの商品"]);
    expect(result.removed).toEqual([]);
  });

  it("取り込み後に手で足した情報を引き継ぐ", () => {
    const existing = [
      goods({
        id: "src-1",
        name: "商品",
        source: "src",
        tags: ["ハロウィーン"],
        eventId: "evt-halloween-2026",
      }),
    ];
    const incoming = [goods({ id: "src-1", name: "商品", price: 1200, source: "src" })];
    const result = mergeGoods(existing, incoming, ["src"], NOW);

    expect(result.goods[0]).toMatchObject({
      price: 1200,
      tags: ["ハロウィーン"],
      eventId: "evt-halloween-2026",
    });
  });

  it("内容が変わらなければ更新扱いにしない", () => {
    const existing = [goods({ id: "src-1", name: "商品", source: "src", ingestedAt: "2026-08-01T00:00:00.000Z" })];
    const incoming = [goods({ id: "src-1", name: "商品", source: "src" })];
    const result = mergeGoods(existing, incoming, ["src"], NOW);

    expect(result.updated).toEqual([]);
    expect(result.added).toEqual([]);
  });

  it("内容が変わっていれば更新として報告する", () => {
    const existing = [goods({ id: "src-1", name: "商品", price: 1000, source: "src" })];
    const incoming = [goods({ id: "src-1", name: "商品", price: 1500, source: "src" })];
    const result = mergeGoods(existing, incoming, ["src"], NOW);

    expect(result.updated.map((i) => i.price)).toEqual([1500]);
  });

  it("同じIDが複数回来ても1件にまとめる", () => {
    const incoming = [
      goods({ id: "src-1", name: "商品", source: "src" }),
      goods({ id: "src-1", name: "商品", source: "src" }),
    ];
    expect(mergeGoods([], incoming, ["src"], NOW).goods).toHaveLength(1);
  });

  it("発売日の新しい順に並べる", () => {
    const incoming = [
      goods({ id: "src-1", name: "古い", releaseDate: "2026-07-01", source: "src" }),
      goods({ id: "src-2", name: "新しい", releaseDate: "2026-12-01", source: "src" }),
    ];
    expect(mergeGoods([], incoming, ["src"], NOW).goods.map((i) => i.name)).toEqual([
      "新しい",
      "古い",
    ]);
  });
});
