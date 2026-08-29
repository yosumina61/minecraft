/**
 * 履歴サンプルから「本日の推移」「平年の傾向」「これからの予測」を求める純粋関数群。
 * ストレージには依存しないので、そのままユニットテストできる。
 */
import type {
  DayType,
  ForecastPoint,
  SeriesPoint,
  TypicalPoint,
  WaitSample,
} from "./types";

/** 1スロット = 15分。1日 = 96スロット */
export const SLOT_MINUTES = 15;
export const SLOTS_PER_DAY = 96;

/** 平年比をこの範囲に丸める（1日ぶんの少ないサンプルで外れ値に引っ張られないように） */
const FACTOR_RANGE: [number, number] = [0.5, 2];
/** 傾向として採用する最小サンプル数 */
const MIN_SAMPLES_PER_SLOT = 2;

const TOKYO_PARTS = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  weekday: "short",
});

export interface TokyoTime {
  /** "YYYY-MM-DD" */
  date: string;
  /** 0-95 */
  slot: number;
  dayType: DayType;
}

/** epoch ms を日本時間の日付・スロット・曜日区分に分解する */
export function tokyoTime(ts: number): TokyoTime {
  const parts = TOKYO_PARTS.formatToParts(new Date(ts));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  // en-CA の hour は 24時制で、深夜0時台が "24" になる環境があるため丸める
  const hour = Number(get("hour")) % 24;
  const minute = Number(get("minute"));
  const weekday = get("weekday");
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    slot: hour * (60 / SLOT_MINUTES) + Math.floor(minute / SLOT_MINUTES),
    dayType: weekday === "Sat" || weekday === "Sun" ? "weekend" : "weekday",
  };
}

/** スロット番号を "14:30" のような時刻表記に */
export function slotLabel(slot: number): string {
  const total = slot * SLOT_MINUTES;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h}:${String(m).padStart(2, "0")}`;
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

function clamp(value: number, [min, max]: [number, number]): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * 指定日の実測系列を作る。
 * 同じスロットに複数サンプルがある場合は、そのスロットで最後に観測した値を採用する。
 */
export function buildDaySeries(samples: WaitSample[], date: string): SeriesPoint[] {
  const bySlot = new Map<number, { ts: number; minutes: number }>();
  for (const sample of samples) {
    if (sample.minutes === null) continue;
    const t = tokyoTime(sample.ts);
    if (t.date !== date) continue;
    const current = bySlot.get(t.slot);
    if (!current || sample.ts >= current.ts) bySlot.set(t.slot, { ts: sample.ts, minutes: sample.minutes });
  }
  return [...bySlot.entries()]
    .map(([slot, v]) => ({ slot, minutes: v.minutes }))
    .sort((a, b) => a.slot - b.slot);
}

/**
 * 同じ曜日区分の過去データからスロットごとの中央値を求める。
 * excludeDate を渡すと、その日（通常は本日）は傾向の計算から外す。
 */
export function buildTypical(
  samples: WaitSample[],
  dayType: DayType,
  excludeDate?: string,
): { typical: TypicalPoint[]; sampleDays: number } {
  const bySlot = new Map<number, number[]>();
  const days = new Set<string>();

  for (const sample of samples) {
    if (sample.minutes === null) continue;
    const t = tokyoTime(sample.ts);
    if (t.dayType !== dayType || t.date === excludeDate) continue;
    days.add(t.date);
    const list = bySlot.get(t.slot);
    if (list) list.push(sample.minutes);
    else bySlot.set(t.slot, [sample.minutes]);
  }

  const typical = [...bySlot.entries()]
    .filter(([, values]) => values.length >= MIN_SAMPLES_PER_SLOT)
    .map(([slot, values]) => ({ slot, median: median(values), samples: values.length }))
    .sort((a, b) => a.slot - b.slot);

  return { typical, sampleDays: days.size };
}

/**
 * 本日の実測が平年に対して何倍かを求める。
 * 実測と傾向の両方があるスロットの比の中央値を使うので、
 * 「午前中が平年の1.3倍 → 午後もおおむね1.3倍」という形で1日の混み具合を反映する。
 */
export function dayFactor(today: SeriesPoint[], typical: TypicalPoint[]): number | null {
  const typicalBySlot = new Map(typical.map((t) => [t.slot, t.median]));
  const ratios: number[] = [];
  for (const point of today) {
    const base = typicalBySlot.get(point.slot);
    if (!base || base <= 0) continue;
    ratios.push(point.minutes / base);
  }
  if (ratios.length === 0) return null;
  const sorted = [...ratios].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const raw = sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return Number(clamp(raw, FACTOR_RANGE).toFixed(2));
}

/**
 * これからのスロットの待ち時間を予測する。
 * 平年の傾向 × 本日の混み具合（dayFactor）というシンプルなモデル。
 * 傾向がなければ空配列を返す（＝予測を出さない）。
 */
export function forecast(
  today: SeriesPoint[],
  typical: TypicalPoint[],
  currentSlot: number,
): ForecastPoint[] {
  if (typical.length === 0) return [];
  const factor = dayFactor(today, typical) ?? 1;
  return typical
    .filter((point) => point.slot >= currentSlot)
    .map((point) => ({ slot: point.slot, minutes: Math.max(5, Math.round((point.median * factor) / 5) * 5) }));
}

/** 現在時刻に最も近い傾向値（前後1スロットまで許容） */
export function typicalAt(typical: TypicalPoint[], slot: number): number | null {
  for (const distance of [0, 1]) {
    for (const candidate of [slot - distance, slot + distance]) {
      const hit = typical.find((t) => t.slot === candidate);
      if (hit) return hit.median;
    }
  }
  return null;
}
