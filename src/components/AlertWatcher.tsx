"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAlertRules, useAlertState } from "@/hooks/useAlertRules";
import { alertMessage, evaluateAlerts, type AlertHit, type AlertState } from "@/lib/alerts";
import { notify } from "@/lib/notify";
import type { ParkId, WaitTimeSnapshot } from "@/lib/types";

const CHECK_INTERVAL_MS = 60_000;
const TOAST_TIMEOUT_MS = 10_000;

/**
 * 通知ルールを見張る常駐コンポーネント。レイアウトに置いて全画面で動かす。
 *
 * アプリを開いているあいだのポーリングで判定する。
 * バックグラウンドでも鳴らすには Web Push（VAPID + プッシュサーバー）が必要で、
 * それは未実装。画面を閉じている間は通知されない。
 */
export default function AlertWatcher() {
  const { rules } = useAlertRules();
  const { alertState, setAlertState } = useAlertState();
  const [toasts, setToasts] = useState<AlertHit[]>([]);

  // ポーリングのたびに interval を張り直さずに済むよう、最新値を ref で持つ
  const stateRef = useRef<AlertState>(alertState);
  const rulesRef = useRef(rules);
  useEffect(() => {
    stateRef.current = alertState;
  }, [alertState]);
  useEffect(() => {
    rulesRef.current = rules;
  }, [rules]);

  const check = useCallback(async () => {
    const currentRules = rulesRef.current;
    if (currentRules.length === 0) return;

    const parks = [...new Set(currentRules.map((r) => r.park))] as ParkId[];
    const snapshots = await Promise.all(
      parks.map(async (park) => {
        try {
          const res = await fetch(`/api/wait-times?park=${park}`, { cache: "no-store" });
          if (!res.ok) return null;
          return (await res.json()) as WaitTimeSnapshot;
        } catch {
          return null;
        }
      }),
    );

    const facilities = snapshots.flatMap((s) => s?.facilities ?? []);
    if (facilities.length === 0) return;

    const { hits, state } = evaluateAlerts(facilities, currentRules, stateRef.current, Date.now());
    stateRef.current = state;
    setAlertState(state);

    for (const hit of hits) {
      const { title, body } = alertMessage(hit);
      void notify({
        title,
        body,
        tag: `${hit.rule.park}:${hit.rule.facility}`,
        url: `/facility/${hit.rule.park}/${encodeURIComponent(hit.rule.facility)}`,
      });
    }
    if (hits.length) setToasts((current) => [...hits, ...current].slice(0, 3));
  }, [setAlertState]);

  useEffect(() => {
    if (rules.length === 0) return;
    void check();
    const timer = setInterval(() => void check(), CHECK_INTERVAL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
    // rules は件数が変わったときだけ張り直せばよい（内容変更は ref 経由で反映される）
  }, [rules.length, check]);

  useEffect(() => {
    if (toasts.length === 0) return;
    const timer = setTimeout(() => setToasts((current) => current.slice(0, -1)), TOAST_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [toasts]);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed inset-x-0 top-2 z-[60] mx-auto flex max-w-2xl flex-col gap-2 px-4"
    >
      {toasts.map((hit) => (
        <div
          key={`${hit.rule.park}:${hit.rule.facility}`}
          className="animate-fade-in flex items-center gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2.5 backdrop-blur"
        >
          <span aria-hidden className="text-lg">
            🔔
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{hit.rule.facility}</p>
            <p className="text-[11px] text-emerald-200">
              いま {hit.minutes}分（{hit.rule.threshold}分以下の通知）
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setToasts((current) =>
                current.filter((t) => t.rule.facility !== hit.rule.facility || t.rule.park !== hit.rule.park),
              )
            }
            aria-label="通知を閉じる"
            className="shrink-0 rounded-full px-2 py-1 text-ink-200 hover:bg-white/10"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
