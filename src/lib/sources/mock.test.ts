import { describe, expect, it } from "vitest";
import { buildMockFacilities } from "./mock";

const NOON = new Date("2026-08-29T03:00:00Z"); // JST 12:00
const NIGHT = new Date("2026-08-29T16:00:00Z"); // JST 翌1:00（閉園後）

describe("buildMockFacilities", () => {
  it("両パークぶんの施設を返す", () => {
    expect(buildMockFacilities("tdl", NOON).length).toBeGreaterThan(20);
    expect(buildMockFacilities("tds", NOON).length).toBeGreaterThan(20);
  });

  it("同じ時刻なら同じ結果になる（決定的）", () => {
    expect(buildMockFacilities("tdl", NOON)).toEqual(buildMockFacilities("tdl", NOON));
  });

  it("閉園時間帯はすべて運営時間外で待ち時間なし", () => {
    const facilities = buildMockFacilities("tds", NIGHT);
    expect(facilities.every((f) => f.status === "closed")).toBe(true);
    expect(facilities.every((f) => f.standbyMinutes === null)).toBe(true);
  });

  it("運営中の施設の待ち時間は5分刻みの正の値", () => {
    const operating = buildMockFacilities("tdl", NOON).filter((f) => f.standbyMinutes !== null);
    expect(operating.length).toBeGreaterThan(0);
    for (const f of operating) {
      expect(f.standbyMinutes! % 5).toBe(0);
      expect(f.standbyMinutes!).toBeGreaterThan(0);
    }
  });

  it("IDはパーク内で一意", () => {
    const ids = buildMockFacilities("tds", NOON).map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
