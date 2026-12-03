/**
 * 公式サイト (tokyodisneyresort.jp) が配信しているリアルタイムJSONを取得して
 * アプリ内の正規化モデル (Facility) に変換するアダプタ。
 *
 * 注意: このJSONは公式に仕様が公開されているAPIではないため、キー名は将来変わり得る。
 * そのため normalizeFacility は「候補キーの総当たり」で値を拾う防御的な実装にしてある。
 * 実データのキーが変わった場合は CANDIDATE_KEYS を足すだけで追従できる。
 */
import type { Facility, FacilityKind, OperatingStatus, ParkId, ShowTime } from "../types";

export const DEFAULT_REALTIME_BASE = "https://www.tokyodisneyresort.jp/_/realtime";

/** park + kind → JSONファイル名 (例: tdl_attraction.json) */
export function realtimeEndpoint(park: ParkId, kind: FacilityKind, base = DEFAULT_REALTIME_BASE): string {
  return `${base}/${park}_${kind}.json`;
}

const CANDIDATE_KEYS = {
  id: ["FacilityID", "facilityId", "facility_id", "id", "Code", "code"],
  name: ["FacilityName", "facilityName", "facility_name", "name", "Name", "title"],
  area: ["AreaName", "areaName", "area_name", "area", "ThemePort", "themePort"],
  standby: [
    "StandbyTime",
    "standbyTime",
    "standby_time",
    "StandbyTimeMin",
    "WaitTime",
    "waitTime",
    "wait_time",
  ],
  status: [
    "FacilityStatus",
    "facilityStatus",
    "OperatingStatus",
    "operatingStatus",
    "status",
    "Status",
  ],
  hours: ["OperatingHours", "operatingHours", "operating_hours", "UseStandbyTimeStyle"],
  update: ["UpdateTime", "updateTime", "update_time", "updatedAt", "LastUpdate"],
  dpa: ["DPA", "dpa", "PremierAccess", "premierAccess"],
  dpaPrice: ["DPAPrice", "dpaPrice", "PremierAccessPrice", "price"],
  priorityPass: ["PP", "pp", "PriorityPass", "priorityPass", "EntryPass"],
  showTimes: ["ShowTimes", "showTimes", "show_times", "PerformanceTimes", "StartTimes"],
  url: ["Url", "url", "DetailUrl", "detailUrl", "link"],
  image: ["ImageUrl", "imageUrl", "image", "Thumbnail", "thumbnail"],
} as const;

type Raw = Record<string, unknown>;

function pick(raw: Raw, keys: readonly string[]): unknown {
  for (const key of keys) {
    if (key in raw && raw[key] !== null && raw[key] !== "") return raw[key];
  }
  return undefined;
}

function asString(value: unknown): string | undefined {
  if (typeof value === "string") return value.trim() || undefined;
  if (typeof value === "number") return String(value);
  return undefined;
}

/** "45" / "45分" / 45 → 45。"—" や "案内終了" のような非数値は null */
export function parseMinutes(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const matched = value.match(/-?\d+/);
  if (!matched) return null;
  const n = Number(matched[0]);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** 真偽値らしきものを広く受ける ("1", "true", 1, true) */
function asBoolean(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value > 0;
  if (typeof value === "string") {
    const v = value.trim().toLowerCase();
    return v === "1" || v === "true" || v === "yes" || v === "販売中" || v === "取得可能";
  }
  if (value && typeof value === "object") {
    const nested = value as Raw;
    if ("available" in nested) return asBoolean(nested.available);
    if ("Status" in nested) return asBoolean(nested.Status);
  }
  return false;
}

const STATUS_PATTERNS: [RegExp, OperatingStatus][] = [
  [/案内(を)?終了|受付終了|本日の(運営|案内)は終了/, "standby_closed"],
  [/一時(運営)?中止|一時停止|中断/, "suspended"],
  [/運営(を)?見合わせ|クローズ|休止|運営時間外|CLOSED/i, "closed"],
  [/運営中|OPEN|通常運営|運営再開/i, "operating"],
];

export function normalizeStatus(value: unknown, standbyMinutes: number | null): OperatingStatus {
  const text = asString(value);
  if (text) {
    for (const [pattern, status] of STATUS_PATTERNS) {
      if (pattern.test(text)) return status;
    }
  }
  // ステータス文言が取れなくても、待ち時間が出ていれば運営中とみなす
  if (standbyMinutes !== null) return "operating";
  return "unknown";
}

/** 運営時間の配列/文字列を "9:00〜21:00" のような表示用テキストへ */
export function normalizeHours(value: unknown): string | undefined {
  const text = asString(value);
  if (text) return text;
  if (!Array.isArray(value)) return undefined;
  const ranges = value
    .map((entry) => {
      if (typeof entry === "string") return entry;
      if (!entry || typeof entry !== "object") return undefined;
      const e = entry as Raw;
      const from = asString(e.OperatingHoursFrom ?? e.from ?? e.From ?? e.start);
      const to = asString(e.OperatingHoursTo ?? e.to ?? e.To ?? e.end);
      if (from && to) return `${from}〜${to}`;
      return from ?? to;
    })
    .filter((v): v is string => Boolean(v));
  return ranges.length ? ranges.join(" / ") : undefined;
}

const TIME_PATTERN = /^\d{1,2}:\d{2}$/;

export function normalizeShowTimes(value: unknown): ShowTime[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const times: ShowTime[] = [];
  for (const entry of value) {
    if (typeof entry === "string") {
      if (TIME_PATTERN.test(entry.trim())) times.push({ time: entry.trim() });
      continue;
    }
    if (!entry || typeof entry !== "object") continue;
    const e = entry as Raw;
    const time = asString(e.StartTime ?? e.startTime ?? e.time ?? e.Time ?? e.PerformanceTime);
    if (!time || !TIME_PATTERN.test(time)) continue;
    times.push({
      time,
      entryRequired: asBoolean(e.EntryRequired ?? e.entryRequired ?? e.Entry),
      note: asString(e.Note ?? e.note ?? e.Status),
    });
  }
  return times.length ? times : undefined;
}

/** 公式JSONの1レコードを Facility に変換する。名前が取れないレコードは捨てる。 */
export function normalizeFacility(raw: unknown, park: ParkId, kind: FacilityKind): Facility | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Raw;
  const name = asString(pick(r, CANDIDATE_KEYS.name));
  if (!name) return null;

  const standbyMinutes = parseMinutes(pick(r, CANDIDATE_KEYS.standby));
  const status = normalizeStatus(pick(r, CANDIDATE_KEYS.status), standbyMinutes);
  const rawId = asString(pick(r, CANDIDATE_KEYS.id));
  const dpaRaw = pick(r, CANDIDATE_KEYS.dpa);
  const ppRaw = pick(r, CANDIDATE_KEYS.priorityPass);

  return {
    id: `${park}-${kind}-${rawId ?? slug(name)}`,
    park,
    kind,
    name,
    area: asString(pick(r, CANDIDATE_KEYS.area)),
    // 案内終了・休止中は待ち時間を出さない（0分と誤解されるため）
    standbyMinutes: status === "operating" ? standbyMinutes : null,
    status,
    operatingHours: normalizeHours(pick(r, CANDIDATE_KEYS.hours)),
    premierAccess:
      dpaRaw === undefined
        ? undefined
        : {
            available: asBoolean(dpaRaw),
            price: parseMinutes(pick(r, CANDIDATE_KEYS.dpaPrice)) ?? undefined,
          },
    priorityPass: ppRaw === undefined ? undefined : { available: asBoolean(ppRaw) },
    showTimes: normalizeShowTimes(pick(r, CANDIDATE_KEYS.showTimes)),
    url: asString(pick(r, CANDIDATE_KEYS.url)),
    imageUrl: asString(pick(r, CANDIDATE_KEYS.image)),
    updatedAt: normalizeUpdateTime(pick(r, CANDIDATE_KEYS.update)),
  };
}

/** "2026-08-29 12:34:56"（日本時間）などをISO8601へ */
export function normalizeUpdateTime(value: unknown): string | undefined {
  const text = asString(value);
  if (!text) return undefined;
  const iso = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(text)
    ? `${text.replace(" ", "T").slice(0, 19)}+09:00`
    : text;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

function slug(name: string): string {
  return encodeURIComponent(name.replace(/\s+/g, "-")).slice(0, 40);
}

/** レスポンス本体（配列 or ラップされたオブジェクト）から施設一覧を取り出す */
export function normalizeList(payload: unknown, park: ParkId, kind: FacilityKind): Facility[] {
  const list = extractArray(payload);
  const facilities: Facility[] = [];
  const seen = new Set<string>();
  for (const raw of list) {
    const facility = normalizeFacility(raw, park, kind);
    if (!facility || seen.has(facility.id)) continue;
    seen.add(facility.id);
    facilities.push(facility);
  }
  return facilities;
}

function extractArray(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === "object") {
    for (const value of Object.values(payload as Raw)) {
      if (Array.isArray(value)) return value;
    }
  }
  return [];
}

export interface FetchOptions {
  base?: string;
  userAgent?: string;
  timeoutMs?: number;
  revalidateSeconds?: number;
}

/** 1パーク・1種別ぶんのリアルタイムJSONを取得して正規化する */
export async function fetchFacilities(
  park: ParkId,
  kind: FacilityKind,
  options: FetchOptions = {},
): Promise<Facility[]> {
  const { base = DEFAULT_REALTIME_BASE, userAgent, timeoutMs = 8000, revalidateSeconds = 60 } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(realtimeEndpoint(park, kind, base), {
      signal: controller.signal,
      headers: {
        accept: "application/json,text/plain,*/*",
        "accept-language": "ja",
        ...(userAgent ? { "user-agent": userAgent } : {}),
      },
      next: { revalidate: revalidateSeconds },
    });
    if (!res.ok) throw new Error(`${park}_${kind}.json が ${res.status} を返しました`);
    return normalizeList(await res.json(), park, kind);
  } finally {
    clearTimeout(timer);
  }
}
