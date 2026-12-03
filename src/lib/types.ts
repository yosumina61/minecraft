/** 東京ディズニーリゾートの2パーク */
export type ParkId = "tdl" | "tds";

/** 施設の種別 */
export type FacilityKind = "attraction" | "greeting" | "show" | "restaurant";

/** 運営状態を正規化したもの */
export type OperatingStatus =
  | "operating" // 通常運営
  | "standby_closed" // 案内終了（受付終了）
  | "suspended" // 一時運営中止
  | "closed" // 運営していない / 休止
  | "unknown";

/** 待ち時間・運営状況を持つ施設 */
export interface Facility {
  id: string;
  park: ParkId;
  kind: FacilityKind;
  name: string;
  /** エリア（ファンタジーランド など） */
  area?: string;
  /** 標準待ち時間（分）。案内終了・休止中などは null */
  standbyMinutes: number | null;
  status: OperatingStatus;
  /** 運営時間の表示用テキスト（例: "9:00〜21:00"） */
  operatingHours?: string;
  /** ディズニー・プレミアアクセス（有料）の販売状況 */
  premierAccess?: {
    available: boolean;
    /** 価格（円）。不明なら undefined */
    price?: number;
  };
  /** 40周年以降のプライオリティパス等、無料の時間指定パス */
  priorityPass?: { available: boolean };
  /** ショー・グリーティングの公演時刻（"11:00" 形式） */
  showTimes?: ShowTime[];
  /** 公式サイトの詳細ページ */
  url?: string;
  imageUrl?: string;
  /** データ提供元が示す更新時刻 (ISO8601) */
  updatedAt?: string;
}

export interface ShowTime {
  /** "HH:mm" */
  time: string;
  /** 抽選・エントリー受付の対象か */
  entryRequired?: boolean;
  /** 満席 / 受付終了などの補足 */
  note?: string;
}

import type { ParkTrend } from "./history/types";

/** パーク単位の待ち時間スナップショット */
export interface WaitTimeSnapshot {
  park: ParkId;
  /** このスナップショットを生成した時刻 (ISO8601) */
  fetchedAt: string;
  /** 実データ元 */
  source: DataSourceKind;
  facilities: Facility[];
  /** live取得に失敗してmockへフォールバックした場合の理由 */
  notice?: string;
  /** 履歴が溜まっている場合のみ付く、パーク全体の混雑度 */
  trend?: ParkTrend;
}

export type DataSourceKind = "live" | "mock";

/** シーズンイベント（ハロウィーン、クリスマス等） */
export interface ParkEvent {
  id: string;
  title: string;
  /** 対象パーク。両パーク開催なら ["tdl","tds"] */
  parks: ParkId[];
  /** ISO日付 "YYYY-MM-DD" */
  startDate: string;
  endDate: string;
  summary: string;
  /** 見どころ（ショー名、デコレーション、限定メニュー等） */
  highlights: string[];
  url?: string;
  imageUrl?: string;
  /** 関連グッズのID */
  relatedGoodsIds?: string[];
}

export type GoodsCategory =
  | "plush" // ぬいぐるみ / ぬいぐるみバッジ
  | "fashion" // アパレル・カチューシャ
  | "accessory" // キーホルダー・ポーチ等
  | "sweets" // お菓子・スーベニア
  | "homeware"
  | "other";

/** 新グッズ */
export interface GoodsItem {
  id: string;
  name: string;
  /** 税込価格（円）。未定なら null */
  price: number | null;
  category: GoodsCategory;
  /** 販売パーク。ボン・ヴォヤージュ等パーク外は "resort" */
  parks: (ParkId | "resort")[];
  /** 発売日 "YYYY-MM-DD" */
  releaseDate: string;
  /** 販売店舗 */
  shops?: string[];
  description: string;
  /** 関連イベントID */
  eventId?: string;
  /** オンライン販売の有無 */
  onlineAvailable?: boolean;
  url?: string;
  imageUrl?: string;
  tags?: string[];
  /** 自動取り込みで作られた場合の取り込み元ID。手入力の項目には付かない */
  source?: string;
  /** 最後に取り込んだ日時 (ISO8601) */
  ingestedAt?: string;
}
