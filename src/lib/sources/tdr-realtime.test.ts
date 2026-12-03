import { describe, expect, it } from "vitest";
import {
  normalizeFacility,
  normalizeHours,
  normalizeList,
  normalizeShowTimes,
  normalizeStatus,
  normalizeUpdateTime,
  parseMinutes,
  realtimeEndpoint,
} from "./tdr-realtime";

describe("realtimeEndpoint", () => {
  it("park と kind からJSONのURLを組み立てる", () => {
    expect(realtimeEndpoint("tds", "attraction", "https://example.com/rt")).toBe(
      "https://example.com/rt/tds_attraction.json",
    );
  });
});

describe("parseMinutes", () => {
  it("数値・数値文字列・単位つき文字列を分に変換する", () => {
    expect(parseMinutes(45)).toBe(45);
    expect(parseMinutes("45")).toBe(45);
    expect(parseMinutes("45分")).toBe(45);
  });

  it("待ち時間が取れない表現は null", () => {
    expect(parseMinutes("案内終了")).toBeNull();
    expect(parseMinutes("—")).toBeNull();
    expect(parseMinutes(undefined)).toBeNull();
    expect(parseMinutes("")).toBeNull();
  });
});

describe("normalizeStatus", () => {
  it("日本語の運営状況を正規化する", () => {
    expect(normalizeStatus("運営中", 30)).toBe("operating");
    expect(normalizeStatus("案内終了", null)).toBe("standby_closed");
    expect(normalizeStatus("一時運営中止", null)).toBe("suspended");
    expect(normalizeStatus("運営時間外", null)).toBe("closed");
  });

  it("ステータス不明でも待ち時間があれば運営中とみなす", () => {
    expect(normalizeStatus(undefined, 20)).toBe("operating");
    expect(normalizeStatus(undefined, null)).toBe("unknown");
  });
});

describe("normalizeHours", () => {
  it("配列の運営時間を表示用テキストにする", () => {
    expect(
      normalizeHours([{ OperatingHoursFrom: "9:00", OperatingHoursTo: "21:00" }]),
    ).toBe("9:00〜21:00");
  });

  it("文字列はそのまま使う", () => {
    expect(normalizeHours("9:00〜21:00")).toBe("9:00〜21:00");
  });
});

describe("normalizeShowTimes", () => {
  it("文字列配列とオブジェクト配列の両方を受け付ける", () => {
    expect(normalizeShowTimes(["10:30", "こわれた値", "13:00"])).toEqual([
      { time: "10:30" },
      { time: "13:00" },
    ]);
    expect(normalizeShowTimes([{ StartTime: "15:20", Note: "受付終了" }])).toEqual([
      { time: "15:20", entryRequired: false, note: "受付終了" },
    ]);
  });
});

describe("normalizeUpdateTime", () => {
  it("日本時間の日時文字列をISO8601に変換する", () => {
    expect(normalizeUpdateTime("2026-08-29 12:00:00")).toBe("2026-08-29T03:00:00.000Z");
  });

  it("解釈できない値は undefined", () => {
    expect(normalizeUpdateTime("不明")).toBeUndefined();
  });
});

describe("normalizeFacility", () => {
  it("公式JSON風のレコードを Facility に変換する", () => {
    const facility = normalizeFacility(
      {
        FacilityID: "521",
        FacilityName: "スプラッシュ・マウンテン",
        AreaName: "クリッターカントリー",
        FacilityStatus: "運営中",
        StandbyTime: "45",
        DPA: "1",
        UpdateTime: "2026-08-29 12:00:00",
      },
      "tdl",
      "attraction",
    );

    expect(facility).toMatchObject({
      id: "tdl-attraction-521",
      park: "tdl",
      kind: "attraction",
      name: "スプラッシュ・マウンテン",
      area: "クリッターカントリー",
      standbyMinutes: 45,
      status: "operating",
      premierAccess: { available: true },
    });
  });

  it("キー名が変わっていても候補キーで拾える", () => {
    const facility = normalizeFacility(
      { name: "ソアリン", waitTime: 90, status: "運営中" },
      "tds",
      "attraction",
    );
    expect(facility?.standbyMinutes).toBe(90);
    expect(facility?.name).toBe("ソアリン");
  });

  it("運営中でない施設の待ち時間は 0分ではなく null にする", () => {
    const facility = normalizeFacility(
      { FacilityName: "ホーンテッドマンション", FacilityStatus: "一時運営中止", StandbyTime: "0" },
      "tdl",
      "attraction",
    );
    expect(facility?.status).toBe("suspended");
    expect(facility?.standbyMinutes).toBeNull();
  });

  it("名前が取れないレコードは捨てる", () => {
    expect(normalizeFacility({ FacilityID: "1" }, "tdl", "attraction")).toBeNull();
    expect(normalizeFacility(null, "tdl", "attraction")).toBeNull();
  });
});

describe("normalizeList", () => {
  it("配列でもラップされたオブジェクトでも取り出せる", () => {
    const raw = [{ FacilityName: "A", StandbyTime: "10" }, { FacilityName: "B" }];
    expect(normalizeList(raw, "tdl", "attraction")).toHaveLength(2);
    expect(normalizeList({ facilities: raw }, "tdl", "attraction")).toHaveLength(2);
  });

  it("同じIDのレコードは重複させない", () => {
    const raw = [
      { FacilityID: "1", FacilityName: "A" },
      { FacilityID: "1", FacilityName: "A" },
    ];
    expect(normalizeList(raw, "tdl", "attraction")).toHaveLength(1);
  });

  it("想定外の形なら空配列", () => {
    expect(normalizeList("これはJSONではない", "tdl", "attraction")).toEqual([]);
  });
});
