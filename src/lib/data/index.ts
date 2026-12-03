/**
 * イベント・グッズのキュレーションデータの読み込み。
 *
 * いまはリポジトリ内のJSONを唯一の情報源にしているが、
 * loadEvents / loadGoods の中身を差し替えるだけで
 * CMS・スプレッドシート・スクレイパーなど別のソースに移行できる。
 */
import type { GoodsItem, ParkEvent } from "../types";
import eventsJson from "./events.json";
import goodsJson from "./goods.json";

export interface CuratedMeta {
  description: string;
  curatedAt: string;
  sample: boolean;
}

export function loadEvents(): { events: ParkEvent[]; meta: CuratedMeta } {
  const events = (eventsJson.events as ParkEvent[])
    .slice()
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  return { events, meta: eventsJson._meta as CuratedMeta };
}

export function loadGoods(): { goods: GoodsItem[]; meta: CuratedMeta } {
  const goods = (goodsJson.goods as GoodsItem[])
    .slice()
    .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  return { goods, meta: goodsJson._meta as CuratedMeta };
}

export function findEvent(id: string | undefined): ParkEvent | undefined {
  if (!id) return undefined;
  return loadEvents().events.find((e) => e.id === id);
}
