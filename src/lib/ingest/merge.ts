/**
 * 取り込んだグッズを既存データにマージする。
 *
 * 方針:
 *  - `source` の付いていない項目は手入力とみなし、取り込みでは絶対に消さない／上書きしない
 *  - 手入力と同名の項目が取り込まれた場合は、手入力を正として取り込み側を捨てる
 *  - 同じ取り込み元の項目は毎回まるごと置き換える（掲載が終わった商品が残らないように）
 *  - ただし取り込み後に手で足した情報（tags・eventId・parks など）は引き継ぐ
 */
import type { GoodsItem } from "../types";

export interface MergeResult {
  goods: GoodsItem[];
  added: GoodsItem[];
  updated: GoodsItem[];
  removed: GoodsItem[];
}

/** 取り込み側では埋められない、手で足された情報を引き継ぐ */
function carryOverManualEdits(incoming: GoodsItem, previous: GoodsItem): GoodsItem {
  return {
    ...incoming,
    tags: incoming.tags ?? previous.tags,
    eventId: incoming.eventId ?? previous.eventId,
    shops: incoming.shops ?? previous.shops,
    parks: previous.parks.length && !incoming.parks.length ? previous.parks : incoming.parks,
    onlineAvailable: incoming.onlineAvailable ?? previous.onlineAvailable,
  };
}

function isSameContent(a: GoodsItem, b: GoodsItem): boolean {
  const strip = ({ ingestedAt: _ignored, ...rest }: GoodsItem) => JSON.stringify(rest);
  return strip(a) === strip(b);
}

export function mergeGoods(
  existing: GoodsItem[],
  incoming: GoodsItem[],
  sourceIds: string[],
  now = new Date(),
): MergeResult {
  const manual = existing.filter((item) => !item.source);
  const manualNames = new Set(manual.map((item) => item.name));
  // 今回取り込んだ元のデータだけを入れ替える。他の取り込み元の結果は残す。
  const untouched = existing.filter((item) => item.source && !sourceIds.includes(item.source));
  const replaced = existing.filter((item) => item.source && sourceIds.includes(item.source));
  const previousById = new Map(replaced.map((item) => [item.id, item]));

  const added: GoodsItem[] = [];
  const updated: GoodsItem[] = [];
  const kept: GoodsItem[] = [];
  const seen = new Set<string>();

  for (const item of incoming) {
    if (manualNames.has(item.name) || seen.has(item.id)) continue;
    seen.add(item.id);

    const previous = previousById.get(item.id);
    const merged = {
      ...(previous ? carryOverManualEdits(item, previous) : item),
      ingestedAt: now.toISOString(),
    };

    if (!previous) added.push(merged);
    else if (!isSameContent(merged, previous)) updated.push(merged);
    kept.push(merged);
  }

  const removed = replaced.filter((item) => !seen.has(item.id));

  const goods = [...manual, ...untouched, ...kept].sort((a, b) =>
    b.releaseDate.localeCompare(a.releaseDate),
  );

  return { goods, added, updated, removed };
}
