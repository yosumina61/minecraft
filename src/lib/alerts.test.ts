import { describe, expect, it } from "vitest";
import { alertKey, alertMessage, evaluateAlerts, type AlertRule, type AlertState } from "./alerts";
import type { Facility } from "./types";

function facility(name: string, minutes: number | null): Facility {
  return {
    id: `tdl-attraction-${name}`,
    park: "tdl",
    kind: "attraction",
    name,
    standbyMinutes: minutes,
    status: minutes === null ? "suspended" : "operating",
  };
}

const RULE: AlertRule = { park: "tdl", facility: "スプラッシュ・マウンテン", threshold: 30 };
const KEY = alertKey(RULE);
const NOW = new Date("2026-08-29T12:00:00+09:00").getTime();

describe("evaluateAlerts", () => {
  it("しきい値以下になったら通知する", () => {
    const { hits, state } = evaluateAlerts([facility(RULE.facility, 20)], [RULE], {}, NOW);
    expect(hits).toEqual([{ rule: RULE, minutes: 20 }]);
    expect(state[KEY]).toEqual({ armed: false, lastFiredAt: NOW });
  });

  it("しきい値ちょうどでも通知する", () => {
    expect(evaluateAlerts([facility(RULE.facility, 30)], [RULE], {}, NOW).hits).toHaveLength(1);
  });

  it("しきい値を超えていれば通知しない", () => {
    const { hits, state } = evaluateAlerts([facility(RULE.facility, 45)], [RULE], {}, NOW);
    expect(hits).toEqual([]);
    expect(state[KEY]).toEqual({ armed: true, lastFiredAt: null });
  });

  it("一度鳴ったら、下がったままでは鳴り続けない", () => {
    const first = evaluateAlerts([facility(RULE.facility, 20)], [RULE], {}, NOW);
    const second = evaluateAlerts([facility(RULE.facility, 15)], [RULE], first.state, NOW + 60_000);
    expect(second.hits).toEqual([]);
  });

  it("しきい値+ヒステリシスを超えて戻れば、また鳴らせるようになる", () => {
    const fired = evaluateAlerts([facility(RULE.facility, 20)], [RULE], {}, NOW);
    // 35分では再武装しない（30 + 10 = 40 を超えていない）
    const stillQuiet = evaluateAlerts([facility(RULE.facility, 35)], [RULE], fired.state, NOW + 60_000);
    expect(stillQuiet.state[KEY].armed).toBe(false);

    const rearmed = evaluateAlerts([facility(RULE.facility, 45)], [RULE], stillQuiet.state, NOW + 120_000);
    expect(rearmed.state[KEY].armed).toBe(true);

    const again = evaluateAlerts([facility(RULE.facility, 20)], [RULE], rearmed.state, NOW + 180_000);
    expect(again.hits).toHaveLength(1);
  });

  it("クールダウンを過ぎれば、下がったままでも再通知する", () => {
    const fired = evaluateAlerts([facility(RULE.facility, 20)], [RULE], {}, NOW);
    const later = evaluateAlerts(
      [facility(RULE.facility, 20)],
      [RULE],
      fired.state,
      NOW + 31 * 60 * 1000,
    );
    expect(later.hits).toHaveLength(1);
  });

  it("運営していない施設では鳴らさず、状態も変えない", () => {
    const previous: AlertState = { [KEY]: { armed: false, lastFiredAt: NOW } };
    const { hits, state } = evaluateAlerts(
      [facility(RULE.facility, null)],
      [RULE],
      previous,
      NOW + 60 * 60 * 1000,
    );
    expect(hits).toEqual([]);
    expect(state[KEY]).toEqual(previous[KEY]);
  });

  it("対象施設が一覧にない場合も状態を保つ", () => {
    const { hits, state } = evaluateAlerts([facility("別の施設", 5)], [RULE], {}, NOW);
    expect(hits).toEqual([]);
    expect(state[KEY]).toEqual({ armed: true, lastFiredAt: null });
  });

  it("パークが違えば別の施設として扱う", () => {
    const tdsRule: AlertRule = { ...RULE, park: "tds" };
    expect(evaluateAlerts([facility(RULE.facility, 10)], [tdsRule], {}, NOW).hits).toEqual([]);
  });

  it("複数ルールを個別に判定する", () => {
    const rules: AlertRule[] = [RULE, { park: "tdl", facility: "ホーンテッドマンション", threshold: 15 }];
    const { hits } = evaluateAlerts(
      [facility(RULE.facility, 20), facility("ホーンテッドマンション", 40)],
      rules,
      {},
      NOW,
    );
    expect(hits.map((h) => h.rule.facility)).toEqual([RULE.facility]);
  });

  it("削除されたルールの状態は残さない", () => {
    const fired = evaluateAlerts([facility(RULE.facility, 20)], [RULE], {}, NOW);
    const { state } = evaluateAlerts([facility(RULE.facility, 20)], [], fired.state, NOW);
    expect(state).toEqual({});
  });
});

describe("alertMessage", () => {
  it("施設名と待ち時間を含む通知文を作る", () => {
    const message = alertMessage({ rule: RULE, minutes: 20 });
    expect(message.title).toBe("スプラッシュ・マウンテン 20分");
    expect(message.body).toBe("待ち時間が30分以下になりました");
  });
});
