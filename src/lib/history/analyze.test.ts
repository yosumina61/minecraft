import { describe, expect, it } from "vitest";
import {
  SLOTS_PER_DAY,
  buildDaySeries,
  buildTypical,
  dayFactor,
  forecast,
  median,
  slotLabel,
  tokyoTime,
  typicalAt,
} from "./analyze";
import type { WaitSample } from "./types";

/** 日本時間の日付・時刻からサンプルを作るテストヘルパー */
function sample(jst: string, minutes: number | null, facility = "スプラッシュ・マウンテン"): WaitSample {
  return {
    park: "tdl",
    facility,
    kind: "attraction",
    ts: new Date(`${jst}+09:00`).getTime(),
    minutes,
    status: minutes === null ? "suspended" : "operating",
  };
}

describe("tokyoTime", () => {
  it("UTCの時刻を日本時間の日付・スロットに変換する", () => {
    // UTC 2026-08-28T16:00Z = JST 2026-08-29 01:00 → slot 4
    const t = tokyoTime(new Date("2026-08-28T16:00:00Z").getTime());
    expect(t.date).toBe("2026-08-29");
    expect(t.slot).toBe(4);
  });

  it("15分刻みでスロットが決まる", () => {
    expect(tokyoTime(new Date("2026-08-29T14:00:00+09:00").getTime()).slot).toBe(56);
    expect(tokyoTime(new Date("2026-08-29T14:14:59+09:00").getTime()).slot).toBe(56);
    expect(tokyoTime(new Date("2026-08-29T14:15:00+09:00").getTime()).slot).toBe(57);
  });

  it("日本時間の0時台は slot 0 から始まる", () => {
    expect(tokyoTime(new Date("2026-08-29T00:00:00+09:00").getTime()).slot).toBe(0);
    expect(tokyoTime(new Date("2026-08-29T23:45:00+09:00").getTime()).slot).toBe(SLOTS_PER_DAY - 1);
  });

  it("土日と平日を区別する", () => {
    expect(tokyoTime(new Date("2026-08-29T12:00:00+09:00").getTime()).dayType).toBe("weekend"); // 土
    expect(tokyoTime(new Date("2026-08-31T12:00:00+09:00").getTime()).dayType).toBe("weekday"); // 月
  });
});

describe("slotLabel", () => {
  it("スロット番号を時刻表記にする", () => {
    expect(slotLabel(0)).toBe("0:00");
    expect(slotLabel(56)).toBe("14:00");
    expect(slotLabel(95)).toBe("23:45");
  });
});

describe("median", () => {
  it("奇数個・偶数個どちらも扱える", () => {
    expect(median([10, 30, 20])).toBe(20);
    expect(median([10, 20, 30, 40])).toBe(25);
    expect(median([])).toBe(0);
  });
});

describe("buildDaySeries", () => {
  it("指定日のサンプルだけを時系列に並べる", () => {
    const samples = [
      sample("2026-08-29T10:00:00", 30),
      sample("2026-08-29T11:00:00", 45),
      sample("2026-08-28T10:00:00", 90),
    ];
    expect(buildDaySeries(samples, "2026-08-29")).toEqual([
      { slot: 40, minutes: 30 },
      { slot: 44, minutes: 45 },
    ]);
  });

  it("同じスロットに複数あれば最後に観測した値を使う", () => {
    const samples = [sample("2026-08-29T10:00:00", 30), sample("2026-08-29T10:10:00", 50)];
    expect(buildDaySeries(samples, "2026-08-29")).toEqual([{ slot: 40, minutes: 50 }]);
  });

  it("運営していない時間帯（null）は系列に載せない", () => {
    const samples = [sample("2026-08-29T10:00:00", null), sample("2026-08-29T11:00:00", 45)];
    expect(buildDaySeries(samples, "2026-08-29")).toEqual([{ slot: 44, minutes: 45 }]);
  });
});

describe("buildTypical", () => {
  const samples = [
    // 平日3日ぶんの14:00
    sample("2026-08-24T14:00:00", 40),
    sample("2026-08-25T14:00:00", 60),
    sample("2026-08-26T14:00:00", 50),
    // 土曜は別グループ
    sample("2026-08-22T14:00:00", 120),
    sample("2026-08-29T14:00:00", 130),
  ];

  it("同じ曜日区分・同じスロットの中央値を返す", () => {
    const { typical, sampleDays } = buildTypical(samples, "weekday");
    expect(typical).toEqual([{ slot: 56, median: 50, samples: 3 }]);
    expect(sampleDays).toBe(3);
  });

  it("土日は平日と混ぜない", () => {
    expect(buildTypical(samples, "weekend").typical).toEqual([
      { slot: 56, median: 125, samples: 2 },
    ]);
  });

  it("excludeDate を渡すとその日を傾向から外す", () => {
    const { typical, sampleDays } = buildTypical(samples, "weekday", "2026-08-26");
    expect(typical).toEqual([{ slot: 56, median: 50, samples: 2 }]);
    expect(sampleDays).toBe(2);
  });

  it("サンプルが1件しかないスロットは傾向として採用しない", () => {
    const thin = [sample("2026-08-24T09:00:00", 20), ...samples];
    const slots = buildTypical(thin, "weekday").typical.map((t) => t.slot);
    expect(slots).not.toContain(36);
  });
});

describe("dayFactor", () => {
  const typical = [
    { slot: 40, median: 40, samples: 3 },
    { slot: 44, median: 50, samples: 3 },
  ];

  it("平年に対する本日の比の中央値を返す", () => {
    const today = [
      { slot: 40, minutes: 60 }, // 1.5倍
      { slot: 44, minutes: 50 }, // 1.0倍
    ];
    expect(dayFactor(today, typical)).toBe(1.25);
  });

  it("重なるスロットがなければ null", () => {
    expect(dayFactor([{ slot: 10, minutes: 30 }], typical)).toBeNull();
    expect(dayFactor([], typical)).toBeNull();
  });

  it("極端な比は 0.5〜2.0 に丸める", () => {
    expect(dayFactor([{ slot: 40, minutes: 400 }], typical)).toBe(2);
    expect(dayFactor([{ slot: 40, minutes: 1 }], typical)).toBe(0.5);
  });
});

describe("forecast", () => {
  const typical = [
    { slot: 40, median: 40, samples: 3 },
    { slot: 44, median: 60, samples: 3 },
    { slot: 48, median: 80, samples: 3 },
  ];

  it("現在より後のスロットだけを、本日の混み具合で補正して返す", () => {
    // 本日は平年の1.5倍のペース
    const today = [{ slot: 40, minutes: 60 }];
    expect(forecast(today, typical, 44)).toEqual([
      { slot: 44, minutes: 90 },
      { slot: 48, minutes: 120 },
    ]);
  });

  it("履歴がなければ予測を出さない", () => {
    expect(forecast([{ slot: 40, minutes: 60 }], [], 40)).toEqual([]);
  });

  it("本日の実測がなければ平年の傾向をそのまま返す", () => {
    expect(forecast([], typical, 44)).toEqual([
      { slot: 44, minutes: 60 },
      { slot: 48, minutes: 80 },
    ]);
  });
});

describe("typicalAt", () => {
  const typical = [{ slot: 40, median: 40, samples: 3 }];

  it("前後1スロットまでなら拾う", () => {
    expect(typicalAt(typical, 40)).toBe(40);
    expect(typicalAt(typical, 41)).toBe(40);
    expect(typicalAt(typical, 39)).toBe(40);
    expect(typicalAt(typical, 43)).toBeNull();
  });
});
