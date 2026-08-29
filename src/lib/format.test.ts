import { describe, expect, it } from "vitest";
import { formatPrice, formatWait, isOngoing, minutesUntil, nextShowTime, todayInTokyo, waitLevel } from "./format";

describe("waitLevel", () => {
  it("待ち時間から混雑度を決める", () => {
    expect(waitLevel(null)).toBe("none");
    expect(waitLevel(15)).toBe("low");
    expect(waitLevel(40)).toBe("medium");
    expect(waitLevel(70)).toBe("high");
    expect(waitLevel(120)).toBe("extreme");
  });
});

describe("formatWait", () => {
  it("待ち時間がなければ運営状況を表示する", () => {
    expect(formatWait(30, "operating")).toBe("30分");
    expect(formatWait(null, "standby_closed")).toBe("案内終了");
  });
});

describe("formatPrice", () => {
  it("税込価格を円表記にする", () => {
    expect(formatPrice(5500)).toBe("¥5,500");
    expect(formatPrice(null)).toBe("価格未定");
  });
});

describe("nextShowTime", () => {
  it("まだ始まっていない直近の回を返す", () => {
    expect(nextShowTime(["10:00", "13:00", "16:30"], "12:00")).toBe("13:00");
    expect(nextShowTime(["10:00", "13:00"], "13:00")).toBe("13:00");
  });

  it("すべて終了していれば null", () => {
    expect(nextShowTime(["10:00", "13:00"], "18:00")).toBeNull();
  });
});

describe("minutesUntil", () => {
  it("開演までの残り分数を返す", () => {
    expect(minutesUntil("13:00", "12:35")).toBe(25);
    expect(minutesUntil("13:00", "13:10")).toBeNull();
  });
});

describe("isOngoing", () => {
  it("開催期間の両端を含めて判定する", () => {
    expect(isOngoing("2026-09-15", "2026-10-31", "2026-09-15")).toBe(true);
    expect(isOngoing("2026-09-15", "2026-10-31", "2026-10-31")).toBe(true);
    expect(isOngoing("2026-09-15", "2026-10-31", "2026-11-01")).toBe(false);
  });
});

describe("todayInTokyo", () => {
  it("日本時間の日付を YYYY-MM-DD で返す", () => {
    // UTC 2026-08-28T16:00Z = JST 2026-08-29 01:00
    expect(todayInTokyo(new Date("2026-08-28T16:00:00Z"))).toBe("2026-08-29");
  });
});
