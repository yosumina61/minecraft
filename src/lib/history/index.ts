/**
 * 履歴の記録と読み出し。
 *
 * 既定では node:sqlite でリポジトリ内の data/history.db に書き込む。
 * 読み取り専用FSやサーバーレス環境で開けない場合は、
 * プロセス内メモリのストアに自動でフォールバックする（履歴は永続化されない）。
 * PostgreSQL などに移す場合は HistoryStore を実装して createStore を差し替える。
 */
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { ParkId, WaitTimeSnapshot } from "../types";
import { SqliteHistoryStore } from "./sqlite-store";
import { buildDaySeries, buildTypical, dayFactor, forecast, median, tokyoTime, typicalAt } from "./analyze";
import { MemoryHistoryStore } from "./memory-store";
import type { HistoryStore } from "./store";
import type { FacilityHistory, ParkTrend, WaitSample } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

function retentionDays(): number {
  const parsed = Number(process.env.TDR_HISTORY_RETENTION_DAYS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 90;
}

function minIntervalMs(): number {
  const parsed = Number(process.env.TDR_HISTORY_MIN_INTERVAL_SECONDS);
  return (Number.isFinite(parsed) && parsed > 0 ? parsed : 300) * 1000;
}

function createStore(): HistoryStore {
  if (process.env.TDR_HISTORY_STORE === "memory") return new MemoryHistoryStore();
  const file = resolve(process.env.TDR_HISTORY_DB || "data/history.db");
  try {
    mkdirSync(dirname(file), { recursive: true });
    return new SqliteHistoryStore(file);
  } catch (error) {
    // 書き込めないFS（サーバーレスなど）ではここに落ちる
    console.warn(
      `[history] SQLiteを開けなかったためメモリ上に履歴を保持します (${(error as Error).message})`,
    );
    return new MemoryHistoryStore();
  }
}

// Next.js の開発サーバーはモジュールを再評価するため、接続をグローバルに保持する
const globalForHistory = globalThis as typeof globalThis & { __tdrHistoryStore?: HistoryStore };

export function getHistoryStore(): HistoryStore {
  globalForHistory.__tdrHistoryStore ??= createStore();
  return globalForHistory.__tdrHistoryStore;
}

/**
 * スナップショットを履歴に記録する。
 * 短い間隔で何度も呼ばれても、直近の記録から一定時間経つまでは書き込まない。
 * @returns 実際に記録したかどうか
 */
export function recordSnapshot(snapshot: WaitTimeSnapshot, now = Date.now()): boolean {
  const store = getHistoryStore();
  const last = store.lastRecordedAt(snapshot.park);
  if (last !== null && now - last < minIntervalMs()) return false;

  const samples: WaitSample[] = snapshot.facilities.map((facility) => ({
    park: facility.park,
    facility: facility.name,
    kind: facility.kind,
    ts: now,
    minutes: facility.standbyMinutes,
    status: facility.status,
  }));
  store.record(samples);

  // 1日1回程度の頻度で古いデータを掃除する
  if (Math.random() < minIntervalMs() / DAY_MS) store.prune(now - retentionDays() * DAY_MS);
  return true;
}

/** 1施設の本日の推移・平年の傾向・これからの予測をまとめて返す */
export function getFacilityHistory(
  park: ParkId,
  facility: string,
  now = Date.now(),
): FacilityHistory {
  const store = getHistoryStore();
  const { date, slot, dayType } = tokyoTime(now);
  const samples = store.listSamples(park, facility, now - retentionDays() * DAY_MS);

  const today = buildDaySeries(samples, date);
  const { typical, sampleDays } = buildTypical(samples, dayType, date);

  return {
    park,
    facility,
    dayType,
    today,
    typical,
    forecast: forecast(today, typical, slot),
    factor: dayFactor(today, typical),
    sampleDays,
    latestSlot: today.length ? today[today.length - 1].slot : null,
  };
}

/** パーク全体の混雑度（平年比）を返す */
export function getParkTrend(park: ParkId, averageNow: number | null, now = Date.now()): ParkTrend {
  const store = getHistoryStore();
  const { slot, dayType, date } = tokyoTime(now);
  const daily = store.dailyAveragesAt(park, dayType, slot).filter((d) => d.date !== date);

  if (daily.length === 0 || averageNow === null) {
    return { park, averageNow, averageTypical: null, factor: null, sampleDays: daily.length };
  }

  const averageTypical = median(daily.map((d) => Math.round(d.average)));
  return {
    park,
    averageNow,
    averageTypical,
    factor: averageTypical > 0 ? Number((averageNow / averageTypical).toFixed(2)) : null,
    sampleDays: daily.length,
  };
}

export { typicalAt };
