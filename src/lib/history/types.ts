import type { FacilityKind, OperatingStatus, ParkId } from "../types";

/** 1施設・1時点の待ち時間サンプル */
export interface WaitSample {
  park: ParkId;
  facility: string;
  kind: FacilityKind;
  /** epoch ms */
  ts: number;
  /** 運営中でない場合は null */
  minutes: number | null;
  status: OperatingStatus;
}

/** 平日 / 土日 で傾向が大きく変わるため、この2種類で束ねる */
export type DayType = "weekday" | "weekend";

/** 1日の実測系列。slot は日本時間0:00からの15分刻みインデックス (0-95) */
export interface SeriesPoint {
  slot: number;
  minutes: number;
}

/** 過去データから求めた「平年の傾向」 */
export interface TypicalPoint {
  slot: number;
  /** 中央値（分） */
  median: number;
  /** 中央値の元になったサンプル数 */
  samples: number;
}

export interface ForecastPoint {
  slot: number;
  minutes: number;
}

/** 1施設ぶんの履歴・傾向・予測 */
export interface FacilityHistory {
  park: ParkId;
  facility: string;
  dayType: DayType;
  /** 本日の実測 */
  today: SeriesPoint[];
  /** 同じ曜日区分の平年の傾向 */
  typical: TypicalPoint[];
  /** 本日これからの予測 */
  forecast: ForecastPoint[];
  /** 本日の混み具合（平年比）。1.2 なら平年の1.2倍。データ不足なら null */
  factor: number | null;
  /** 傾向の算出に使った日数 */
  sampleDays: number;
  /** 直近の実測が入っている slot */
  latestSlot: number | null;
}

/** パーク全体の混雑度 */
export interface ParkTrend {
  park: ParkId;
  /** 現在の平均待ち時間（分） */
  averageNow: number | null;
  /** 平年の同時刻の平均待ち時間（分） */
  averageTypical: number | null;
  /** 平年比。1.18 なら平年より18%混んでいる */
  factor: number | null;
  sampleDays: number;
}
