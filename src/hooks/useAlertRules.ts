"use client";

import { useCallback } from "react";
import { alertKey, type AlertRule, type AlertState } from "@/lib/alerts";
import { isParkId } from "@/lib/parks";
import { usePersistentState } from "./usePersistentState";

const RULES_KEY = "tdr-navi:alerts";
const STATE_KEY = "tdr-navi:alert-state";

const EMPTY_RULES: AlertRule[] = [];
const EMPTY_STATE: AlertState = {};

/** 選べるしきい値（分） */
export const ALERT_THRESHOLDS = [10, 15, 20, 30, 45, 60] as const;

function reviveRules(raw: unknown): AlertRule[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is AlertRule =>
      Boolean(item) &&
      typeof item === "object" &&
      isParkId((item as AlertRule).park) &&
      typeof (item as AlertRule).facility === "string" &&
      typeof (item as AlertRule).threshold === "number",
  );
}

function reviveState(raw: unknown): AlertState {
  return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as AlertState) : {};
}

/** 「◯分を下回ったら通知」のルール管理 */
export function useAlertRules() {
  const { value: rules, ready, update } = usePersistentState(RULES_KEY, EMPTY_RULES, reviveRules);

  const setRule = useCallback(
    (rule: AlertRule) =>
      update((current) => [...current.filter((r) => alertKey(r) !== alertKey(rule)), rule]),
    [update],
  );

  const removeRule = useCallback(
    (target: Pick<AlertRule, "park" | "facility">) =>
      update((current) => current.filter((r) => alertKey(r) !== alertKey(target))),
    [update],
  );

  const findRule = useCallback(
    (target: Pick<AlertRule, "park" | "facility">) =>
      rules.find((r) => alertKey(r) === alertKey(target)),
    [rules],
  );

  return { rules, ready, setRule, removeRule, findRule };
}

/** 発火済み・再武装待ちの状態。通知の判定は lib/alerts の evaluateAlerts が行う。 */
export function useAlertState() {
  const { value, update } = usePersistentState(STATE_KEY, EMPTY_STATE, reviveState);
  return { alertState: value, setAlertState: update };
}
