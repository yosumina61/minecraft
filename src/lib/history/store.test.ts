import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { MemoryHistoryStore } from "./memory-store";
import { SqliteHistoryStore } from "./sqlite-store";
import type { HistoryStore } from "./store";
import type { WaitSample } from "./types";

function sample(jst: string, minutes: number | null, facility = "ソアリン"): WaitSample {
  return {
    park: "tds",
    facility,
    kind: "attraction",
    ts: new Date(`${jst}+09:00`).getTime(),
    minutes,
    status: minutes === null ? "closed" : "operating",
  };
}

const tempDir = mkdtempSync(join(tmpdir(), "tdr-history-"));
afterAll(() => rmSync(tempDir, { recursive: true, force: true }));

// 実装が入れ替わっても同じ振る舞いであることを担保するため、同じ本文を両方に流す
const implementations: [string, () => HistoryStore][] = [
  ["MemoryHistoryStore", () => new MemoryHistoryStore()],
  ["SqliteHistoryStore", () => new SqliteHistoryStore(join(tempDir, `${Math.random()}.db`))],
];

describe.each(implementations)("%s", (_name, create) => {
  it("記録したサンプルを時系列で読み出せる", () => {
    const store = create();
    store.record([sample("2026-08-29T11:00:00", 60), sample("2026-08-29T10:00:00", 40)]);

    const rows = store.listSamples("tds", "ソアリン", 0);
    expect(rows.map((r) => r.minutes)).toEqual([40, 60]);
  });

  it("同じ park+facility+ts は上書きされ、重複しない", () => {
    const store = create();
    store.record([sample("2026-08-29T10:00:00", 40)]);
    store.record([sample("2026-08-29T10:00:00", 75)]);

    const rows = store.listSamples("tds", "ソアリン", 0);
    expect(rows).toHaveLength(1);
    expect(rows[0].minutes).toBe(75);
  });

  it("運営していない時間帯は minutes が null のまま保存される", () => {
    const store = create();
    store.record([sample("2026-08-29T22:00:00", null)]);
    expect(store.listSamples("tds", "ソアリン", 0)[0].minutes).toBeNull();
  });

  it("since より古いサンプルは返さない", () => {
    const store = create();
    store.record([sample("2026-08-28T10:00:00", 30), sample("2026-08-29T10:00:00", 40)]);

    const since = new Date("2026-08-29T00:00:00+09:00").getTime();
    expect(store.listSamples("tds", "ソアリン", since).map((r) => r.minutes)).toEqual([40]);
  });

  it("他のパーク・他の施設のサンプルは混ざらない", () => {
    const store = create();
    store.record([
      sample("2026-08-29T10:00:00", 40),
      { ...sample("2026-08-29T10:00:00", 99), facility: "タワー・オブ・テラー" },
      { ...sample("2026-08-29T10:00:00", 88), park: "tdl" },
    ]);
    expect(store.listSamples("tds", "ソアリン", 0)).toHaveLength(1);
  });

  it("スロットごとの日別平均を返す（同じ曜日区分のみ）", () => {
    const store = create();
    store.record([
      // 平日 14:00 = slot 56
      sample("2026-08-24T14:00:00", 40),
      { ...sample("2026-08-24T14:00:00", 80), facility: "タワー・オブ・テラー" },
      sample("2026-08-25T14:00:00", 60),
      // 土曜は別グループなので出てこない
      sample("2026-08-29T14:00:00", 200),
    ]);

    expect(store.dailyAveragesAt("tds", "weekday", 56)).toEqual([
      { date: "2026-08-24", average: 60 }, // (40+80)/2
      { date: "2026-08-25", average: 60 },
    ]);
  });

  it("アトラクション以外は日別平均に含めない", () => {
    const store = create();
    store.record([
      sample("2026-08-24T14:00:00", 40),
      { ...sample("2026-08-24T14:00:00", 200), facility: "マゼランズ", kind: "restaurant" as const },
    ]);
    expect(store.dailyAveragesAt("tds", "weekday", 56)).toEqual([
      { date: "2026-08-24", average: 40 },
    ]);
  });

  it("最終記録時刻をパークごとに返す", () => {
    const store = create();
    expect(store.lastRecordedAt("tds")).toBeNull();

    store.record([sample("2026-08-29T10:00:00", 40), sample("2026-08-29T11:00:00", 60)]);
    expect(store.lastRecordedAt("tds")).toBe(new Date("2026-08-29T11:00:00+09:00").getTime());
    expect(store.lastRecordedAt("tdl")).toBeNull();
  });

  it("prune で指定時刻より古いサンプルを消す", () => {
    const store = create();
    store.record([sample("2026-08-01T10:00:00", 30), sample("2026-08-29T10:00:00", 40)]);

    store.prune(new Date("2026-08-15T00:00:00+09:00").getTime());
    expect(store.count()).toBe(1);
    expect(store.listSamples("tds", "ソアリン", 0)[0].minutes).toBe(40);
  });
});
