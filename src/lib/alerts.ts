/**
 * 「待ち時間が◯分を下回ったら知らせる」通知の判定ロジック。
 *
 * 通知そのものはブラウザ側で出すが、いつ鳴らすかの判断はここに閉じてある。
 * 待ち時間はしきい値の前後を行き来しやすいので、
 * 一度鳴ったら「armed（発火待ち）」を解除し、
 *   - しきい値 + ヒステリシス を超えて戻る
 *   - もしくはクールダウン時間が過ぎる
 * まで再通知しない。
 */
import type { Facility, ParkId } from "./types";

export interface AlertRule {
  park: ParkId;
  facility: string;
  /** この分数以下になったら通知する */
  threshold: number;
}

export interface AlertRuleState {
  /** 次に条件を満たしたら鳴らしてよいか */
  armed: boolean;
  /** 最後に鳴らした時刻 (epoch ms) */
  lastFiredAt: number | null;
}

export type AlertState = Record<string, AlertRuleState>;

export interface AlertHit {
  rule: AlertRule;
  minutes: number;
}

export interface EvaluateOptions {
  /** しきい値をこの分数だけ超えて戻ったら再武装する */
  hysteresisMinutes?: number;
  /** この時間が過ぎたら、待ち時間が下がったままでも再武装する */
  cooldownMs?: number;
}

const DEFAULT_HYSTERESIS = 10;
const DEFAULT_COOLDOWN_MS = 30 * 60 * 1000;

export function alertKey(rule: Pick<AlertRule, "park" | "facility">): string {
  return `${rule.park}:${rule.facility}`;
}

/**
 * 現在の待ち時間と通知ルールを突き合わせて、鳴らすべきものと次の状態を返す。
 * 状態を引数と戻り値で受け渡す純粋関数なので、保存先（localStorage等）に依存しない。
 */
export function evaluateAlerts(
  facilities: Facility[],
  rules: AlertRule[],
  state: AlertState,
  now: number,
  options: EvaluateOptions = {},
): { hits: AlertHit[]; state: AlertState } {
  const { hysteresisMinutes = DEFAULT_HYSTERESIS, cooldownMs = DEFAULT_COOLDOWN_MS } = options;
  const byKey = new Map(facilities.map((f) => [alertKey({ park: f.park, facility: f.name }), f]));

  const hits: AlertHit[] = [];
  const nextState: AlertState = {};

  for (const rule of rules) {
    const key = alertKey(rule);
    const previous = state[key] ?? { armed: true, lastFiredAt: null };
    const facility = byKey.get(key);

    // 対象が見つからない・運営していない場合は状態を持ち越すだけ
    if (!facility || facility.standbyMinutes === null) {
      nextState[key] = previous;
      continue;
    }

    const minutes = facility.standbyMinutes;
    let { armed, lastFiredAt } = previous;

    // 再武装の判定を先に行う（同じ回で「戻ってまた下がった」を取りこぼさないため）
    if (!armed) {
      const recovered = minutes > rule.threshold + hysteresisMinutes;
      const cooledDown = lastFiredAt !== null && now - lastFiredAt >= cooldownMs;
      if (recovered || cooledDown) armed = true;
    }

    if (armed && minutes <= rule.threshold) {
      hits.push({ rule, minutes });
      armed = false;
      lastFiredAt = now;
    }

    nextState[key] = { armed, lastFiredAt };
  }

  return { hits, state: nextState };
}

/** 通知の本文 */
export function alertMessage(hit: AlertHit): { title: string; body: string } {
  return {
    title: `${hit.rule.facility} ${hit.minutes}分`,
    body: `待ち時間が${hit.rule.threshold}分以下になりました`,
  };
}
