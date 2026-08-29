import type { GoodsCategory, OperatingStatus } from "./types";

export const STATUS_LABEL: Record<OperatingStatus, string> = {
  operating: "運営中",
  standby_closed: "案内終了",
  suspended: "一時中止",
  closed: "運営時間外",
  unknown: "不明",
};

export const GOODS_CATEGORY_LABEL: Record<GoodsCategory, string> = {
  plush: "ぬいぐるみ",
  fashion: "ファッション",
  accessory: "雑貨・小物",
  sweets: "お菓子",
  homeware: "ホーム用品",
  other: "その他",
};

/** 待ち時間の混雑度。色分けの基準に使う */
export type WaitLevel = "none" | "low" | "medium" | "high" | "extreme";

export function waitLevel(minutes: number | null): WaitLevel {
  if (minutes === null) return "none";
  if (minutes <= 20) return "low";
  if (minutes <= 45) return "medium";
  if (minutes <= 80) return "high";
  return "extreme";
}

export function formatWait(minutes: number | null, status: OperatingStatus): string {
  if (minutes !== null) return `${minutes}分`;
  return STATUS_LABEL[status];
}

export function formatPrice(price: number | null): string {
  if (price === null) return "価格未定";
  return `¥${price.toLocaleString("ja-JP")}`;
}

/** "2026-08-29" → "8/29(土)" */
export function formatShortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00+09:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    month: "numeric",
    day: "numeric",
    weekday: "short",
  })
    .format(d)
    .replace(/\s/g, "");
}

/** ISO日時 → "12:34 更新" 用の時刻表記（日本時間） */
export function formatClock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "--:--";
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

/** 今日（日本時間）の "YYYY-MM-DD" */
export function todayInTokyo(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** 開催中かどうか（日本時間の日付で判定、両端を含む） */
export function isOngoing(startDate: string, endDate: string, today = todayInTokyo()): boolean {
  return startDate <= today && today <= endDate;
}

/** 日本時間の現在時刻を "HH:mm" で返す */
export function currentTimeInTokyo(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":");
  return Number(h) * 60 + Number(m);
}

/** 公演時刻の配列から、まだ始まっていない直近の回を返す。すべて終了なら null */
export function nextShowTime(times: string[], now: string = currentTimeInTokyo()): string | null {
  const current = toMinutes(now);
  const upcoming = times
    .filter((t) => /^\d{1,2}:\d{2}$/.test(t))
    .sort((a, b) => toMinutes(a) - toMinutes(b))
    .find((t) => toMinutes(t) >= current);
  return upcoming ?? null;
}

/** 開演までの残り分数。過ぎていれば null */
export function minutesUntil(time: string, now: string = currentTimeInTokyo()): number | null {
  const diff = toMinutes(time) - toMinutes(now);
  return diff >= 0 ? diff : null;
}
