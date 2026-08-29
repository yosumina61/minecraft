/**
 * オフライン開発用のサンプルデータ源。
 * 公式JSONに到達できない環境（CI・ローカル・ネットワーク制限下）でも
 * アプリの全機能を動かせるように、実在の施設名をもとに待ち時間を擬似生成する。
 *
 * 生成値は「現在時刻の5分バケット + 施設名」から決まる決定的な擬似乱数なので、
 * リロードしても数字が暴れず、時間が経つと自然に変動する。
 */
import type { Facility, FacilityKind, OperatingStatus, ParkId } from "../types";

interface CatalogEntry {
  name: string;
  area: string;
  kind: FacilityKind;
  /** 平常時の目安待ち時間（分）。0 は待ち時間非公開の施設 */
  baseWait: number;
  /** ディズニー・プレミアアクセス対象 */
  dpa?: boolean;
  showTimes?: string[];
}

const TDL_CATALOG: CatalogEntry[] = [
  { name: "美女と野獣“魔法のものがたり”", area: "ファンタジーランド", kind: "attraction", baseWait: 120, dpa: true },
  { name: "ベイマックスのハッピーライド", area: "トゥモローランド", kind: "attraction", baseWait: 60, dpa: true },
  { name: "スプラッシュ・マウンテン", area: "クリッターカントリー", kind: "attraction", baseWait: 70, dpa: true },
  { name: "ビッグサンダー・マウンテン", area: "ウエスタンランド", kind: "attraction", baseWait: 65, dpa: true },
  { name: "スペース・マウンテン", area: "トゥモローランド", kind: "attraction", baseWait: 55 },
  { name: "ホーンテッドマンション", area: "ファンタジーランド", kind: "attraction", baseWait: 45 },
  { name: "プーさんのハニーハント", area: "ファンタジーランド", kind: "attraction", baseWait: 60 },
  { name: "モンスターズ・インク“ライド&ゴーシーク!”", area: "トゥモローランド", kind: "attraction", baseWait: 50 },
  { name: "バズ・ライトイヤーのアストロブラスター", area: "トゥモローランド", kind: "attraction", baseWait: 40 },
  { name: "スター・ツアーズ:ザ・アドベンチャーズ・コンティニュー", area: "トゥモローランド", kind: "attraction", baseWait: 30 },
  { name: "カリブの海賊", area: "アドベンチャーランド", kind: "attraction", baseWait: 20 },
  { name: "ジャングルクルーズ:ワイルドライフ・エクスペディション", area: "アドベンチャーランド", kind: "attraction", baseWait: 30 },
  { name: "イッツ・ア・スモールワールド", area: "ファンタジーランド", kind: "attraction", baseWait: 25 },
  { name: "ピーターパン空の旅", area: "ファンタジーランド", kind: "attraction", baseWait: 40 },
  { name: "白雪姫と七人のこびと", area: "ファンタジーランド", kind: "attraction", baseWait: 20 },
  { name: "ピノキオの冒険旅行", area: "ファンタジーランド", kind: "attraction", baseWait: 15 },
  { name: "空飛ぶダンボ", area: "ファンタジーランド", kind: "attraction", baseWait: 20 },
  { name: "アリスのティーパーティー", area: "ファンタジーランド", kind: "attraction", baseWait: 10 },
  { name: "キャッスルカルーセル", area: "ファンタジーランド", kind: "attraction", baseWait: 10 },
  { name: "ロジャーラビットのカートゥーンスピン", area: "トゥーンタウン", kind: "attraction", baseWait: 35 },
  { name: "ガジェットのゴーコースター", area: "トゥーンタウン", kind: "attraction", baseWait: 25 },
  { name: "ウエスタンリバー鉄道", area: "アドベンチャーランド", kind: "attraction", baseWait: 15 },
  { name: "蒸気船マークトウェイン号", area: "ウエスタンランド", kind: "attraction", baseWait: 15 },
  { name: "ミッキーの家とミート・ミッキー", area: "トゥーンタウン", kind: "greeting", baseWait: 50 },
  { name: "ウッドチャック・グリーティングトレイル", area: "ウエスタンランド", kind: "greeting", baseWait: 35 },
  { name: "ヴィレッジグリーティングプレイス", area: "トゥーンタウン", kind: "greeting", baseWait: 30 },
  {
    name: "クラブマウスビート",
    area: "トゥモローランド",
    kind: "show",
    baseWait: 0,
    showTimes: ["10:20", "12:10", "14:00", "16:30"],
  },
  {
    name: "ジャンボリミッキー!レッツ・ダンス!",
    area: "ウエスタンランド",
    kind: "show",
    baseWait: 0,
    showTimes: ["9:45", "11:30", "13:20", "15:10", "17:00"],
  },
  {
    name: "ハーモニー・イン・カラー",
    area: "パレードルート",
    kind: "show",
    baseWait: 0,
    showTimes: ["13:30"],
  },
  {
    name: "エレクトリカルパレード・ドリームライツ",
    area: "パレードルート",
    kind: "show",
    baseWait: 0,
    showTimes: ["19:30"],
  },
  { name: "クリスタルパレス・レストラン", area: "ワールドバザール", kind: "restaurant", baseWait: 30 },
  { name: "イーストサイド・カフェ", area: "ワールドバザール", kind: "restaurant", baseWait: 25 },
  { name: "ポリネシアンテラス・レストラン", area: "アドベンチャーランド", kind: "restaurant", baseWait: 0 },
  { name: "れすとらん北齋", area: "ワールドバザール", kind: "restaurant", baseWait: 20 },
];

const TDS_CATALOG: CatalogEntry[] = [
  { name: "アナとエルサのフローズンジャーニー", area: "ファンタジースプリングス", kind: "attraction", baseWait: 140, dpa: true },
  { name: "ラプンツェルのランタンフェスティバル", area: "ファンタジースプリングス", kind: "attraction", baseWait: 110, dpa: true },
  { name: "ピーターパンのネバーランドアドベンチャー", area: "ファンタジースプリングス", kind: "attraction", baseWait: 100, dpa: true },
  { name: "ピクシー・ホロウのフェアリー・フライト", area: "ファンタジースプリングス", kind: "attraction", baseWait: 80, dpa: true },
  { name: "ソアリン:ファンタスティック・フライト", area: "メディテレーニアンハーバー", kind: "attraction", baseWait: 95, dpa: true },
  { name: "トイ・ストーリー・マニア!", area: "アメリカンウォーターフロント", kind: "attraction", baseWait: 85, dpa: true },
  { name: "タワー・オブ・テラー", area: "アメリカンウォーターフロント", kind: "attraction", baseWait: 60, dpa: true },
  { name: "センター・オブ・ジ・アース", area: "ミステリアスアイランド", kind: "attraction", baseWait: 70, dpa: true },
  { name: "インディ・ジョーンズ・アドベンチャー:クリスタルスカルの魔宮", area: "ロストリバーデルタ", kind: "attraction", baseWait: 55, dpa: true },
  { name: "海底2万マイル", area: "ミステリアスアイランド", kind: "attraction", baseWait: 40 },
  { name: "ニモ&フレンズ・シーライダー", area: "ポートディスカバリー", kind: "attraction", baseWait: 35 },
  { name: "レイジングスピリッツ", area: "ロストリバーデルタ", kind: "attraction", baseWait: 45 },
  { name: "アクアトピア", area: "ポートディスカバリー", kind: "attraction", baseWait: 25 },
  { name: "フランダーのフライングフィッシュコースター", area: "マーメイドラグーン", kind: "attraction", baseWait: 30 },
  { name: "ジャンピン・ジェリーフィッシュ", area: "マーメイドラグーン", kind: "attraction", baseWait: 15 },
  { name: "スカットルのスクーター", area: "マーメイドラグーン", kind: "attraction", baseWait: 20 },
  { name: "シンドバッド・ストーリーブック・ヴォヤッジ", area: "アラビアンコースト", kind: "attraction", baseWait: 10 },
  { name: "マジックランプシアター", area: "アラビアンコースト", kind: "attraction", baseWait: 25 },
  { name: "ジャスミンのフライングカーペット", area: "アラビアンコースト", kind: "attraction", baseWait: 15 },
  { name: "タートル・トーク", area: "アメリカンウォーターフロント", kind: "attraction", baseWait: 30 },
  { name: "ヴェネツィアン・ゴンドラ", area: "メディテレーニアンハーバー", kind: "attraction", baseWait: 25 },
  { name: "ディズニーシー・トランジットスチーマーライン", area: "メディテレーニアンハーバー", kind: "attraction", baseWait: 15 },
  { name: "“ミート&スマイル!”", area: "ロストリバーデルタ", kind: "greeting", baseWait: 40 },
  { name: "ヴィレッジ・グリーティングプレイス(ダッフィー)", area: "ケープコッド", kind: "greeting", baseWait: 55 },
  {
    name: "ビリーヴ!~シー・オブ・ドリームス~",
    area: "メディテレーニアンハーバー",
    kind: "show",
    baseWait: 0,
    showTimes: ["19:45"],
  },
  {
    name: "ソング・オブ・ミラージュ",
    area: "ロストリバーデルタ",
    kind: "show",
    baseWait: 0,
    showTimes: ["10:30", "12:40", "15:20"],
  },
  {
    name: "マーメイドラグーンシアター",
    area: "マーメイドラグーン",
    kind: "show",
    baseWait: 0,
    showTimes: ["10:00", "11:00", "13:00", "14:00", "15:00", "16:00"],
  },
  { name: "マゼランズ", area: "メディテレーニアンハーバー", kind: "restaurant", baseWait: 40 },
  { name: "リストランテ・ディ・カナレット", area: "メディテレーニアンハーバー", kind: "restaurant", baseWait: 30 },
  { name: "S.S.コロンビア・ダイニングルーム", area: "アメリカンウォーターフロント", kind: "restaurant", baseWait: 25 },
  { name: "ホライズンベイ・レストラン", area: "ポートディスカバリー", kind: "restaurant", baseWait: 20 },
  { name: "ヴォルケイニア・レストラン", area: "ミステリアスアイランド", kind: "restaurant", baseWait: 15 },
];

const CATALOGS: Record<ParkId, CatalogEntry[]> = { tdl: TDL_CATALOG, tds: TDS_CATALOG };

/** 文字列 → 32bit ハッシュ (FNV-1a) */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** 0〜1 の決定的な擬似乱数 */
function noise(seed: string): number {
  return (hash(seed) % 10000) / 10000;
}

/** 開園9:00〜閉園21:00を想定した時間帯係数（昼のピークで待ちが伸びる） */
function timeOfDayFactor(hour: number): number {
  if (hour < 9 || hour >= 21) return 0;
  const peakDistance = Math.abs(hour - 14);
  return Math.max(0.35, 1.25 - peakDistance * 0.11);
}

function tokyoHour(now: Date): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tokyo", hour: "2-digit", hour12: false }).format(now),
  );
}

export function buildMockFacilities(park: ParkId, now: Date = new Date()): Facility[] {
  // 5分単位で値が動く。同じ5分間なら何度呼んでも同じ結果になる。
  const bucket = Math.floor(now.getTime() / (5 * 60 * 1000));
  const hour = tokyoHour(now);
  const factor = timeOfDayFactor(hour);
  const parkClosed = factor === 0;

  return CATALOGS[park].map((entry) => {
    const seed = `${entry.name}:${bucket}`;
    const roll = noise(seed);
    let status: OperatingStatus = "operating";
    if (parkClosed) status = "closed";
    else if (roll > 0.97) status = "suspended";
    else if (hour >= 20 && roll > 0.8) status = "standby_closed";

    const jitter = 0.7 + noise(`${seed}:j`) * 0.6;
    const minutes =
      entry.baseWait === 0 || status !== "operating"
        ? null
        : Math.max(5, Math.round((entry.baseWait * factor * jitter) / 5) * 5);

    return {
      id: `${park}-${entry.kind}-${hash(entry.name).toString(36)}`,
      park,
      kind: entry.kind,
      name: entry.name,
      area: entry.area,
      standbyMinutes: minutes,
      status,
      operatingHours: entry.kind === "restaurant" ? "10:30〜20:30" : "9:00〜21:00",
      premierAccess: entry.dpa ? { available: !parkClosed && roll < 0.6, price: 2000 } : undefined,
      showTimes: entry.showTimes?.map((time) => ({ time })),
      updatedAt: new Date(bucket * 5 * 60 * 1000).toISOString(),
    } satisfies Facility;
  });
}
