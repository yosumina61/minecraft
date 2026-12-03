/**
 * 開発用: 過去N日ぶんの履歴をサンプルデータから生成して投入する。
 * グラフや混雑予測を、履歴が溜まるのを待たずに確認するために使う。
 *
 *   npm run seed:history -- --days 21
 */
import { getHistoryStore } from "@/lib/history";
import { SLOT_MINUTES } from "@/lib/history/analyze";
import type { WaitSample } from "@/lib/history/types";
import { PARK_IDS } from "@/lib/parks";
import { buildMockFacilities } from "@/lib/sources/mock";

const DAY_MS = 24 * 60 * 60 * 1000;
const SLOT_MS = SLOT_MINUTES * 60 * 1000;
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

function parseDays(argv: string[]): number {
  const index = argv.indexOf("--days");
  const value = index >= 0 ? Number(argv[index + 1]) : NaN;
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 14;
}

const days = parseDays(process.argv.slice(2));
const store = getHistoryStore();
const now = Date.now();
let written = 0;

/** その日の日本時間0:00に対応する epoch ms */
function tokyoMidnight(ts: number): number {
  return Math.floor((ts + JST_OFFSET_MS) / DAY_MS) * DAY_MS - JST_OFFSET_MS;
}

const currentSlot = Math.floor((now - tokyoMidnight(now)) / SLOT_MS);

// 過去days日ぶん＋本日の現在時刻まで。開園前後（8:00〜22:00）だけを埋める。
for (let dayOffset = days; dayOffset >= 0; dayOffset -= 1) {
  const midnight = tokyoMidnight(now - dayOffset * DAY_MS);
  for (let slot = 32; slot <= 88; slot += 1) {
    if (dayOffset === 0 && slot > currentSlot) break;
    const ts = midnight + slot * SLOT_MS;
    const samples: WaitSample[] = PARK_IDS.flatMap((park) =>
      buildMockFacilities(park, new Date(ts)).map((facility) => ({
        park,
        facility: facility.name,
        kind: facility.kind,
        ts,
        minutes: facility.standbyMinutes,
        status: facility.status,
      })),
    );
    store.record(samples);
    written += samples.length;
  }
}

console.log(`${days}日ぶん・${written}件のサンプルを ${store.kind} に投入しました（合計 ${store.count()}件）`);
