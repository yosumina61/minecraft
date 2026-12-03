import type { ParkId } from "../types";
import type { DayType, WaitSample } from "./types";

/** 1日ぶんのパーク平均（平年の混雑度を出すのに使う） */
export interface DailyAverage {
  date: string;
  average: number;
}

export interface HistoryStore {
  readonly kind: "sqlite" | "memory";
  /** サンプルをまとめて記録する（同じ park+facility+ts は上書き） */
  record(samples: WaitSample[]): void;
  /** 1施設の since 以降のサンプル */
  listSamples(park: ParkId, facility: string, sinceTs: number): WaitSample[];
  /** 指定スロット・曜日区分における、日ごとのアトラクション平均待ち時間 */
  dailyAveragesAt(park: ParkId, dayType: DayType, slot: number): DailyAverage[];
  /** そのパークを最後に記録した時刻 (epoch ms) */
  lastRecordedAt(park: ParkId): number | null;
  /** 指定時刻より古いサンプルを削除する */
  prune(beforeTs: number): void;
  /** 保持しているサンプル総数 */
  count(): number;
}
