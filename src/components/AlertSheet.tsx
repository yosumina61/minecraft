"use client";

import { useEffect, useState } from "react";
import { ALERT_THRESHOLDS, useAlertRules } from "@/hooks/useAlertRules";
import { notificationPermission, requestNotificationPermission } from "@/lib/notify";
import type { ParkId } from "@/lib/types";

/** 待ち時間の通知しきい値を設定するボトムシート */
export default function AlertSheet({
  park,
  facility,
  onClose,
}: {
  park: ParkId;
  facility: string;
  onClose: () => void;
}) {
  const { findRule, setRule, removeRule } = useAlertRules();
  const current = findRule({ park, facility });
  const [permission, setPermission] = useState<string>("default");

  useEffect(() => {
    setPermission(notificationPermission());
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const choose = async (threshold: number) => {
    setRule({ park, facility, threshold });
    // 設定した直後に許可を求める（先に求めても何のための許可か伝わらないため）
    setPermission(await requestNotificationPermission());
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-label={`${facility}の通知設定`}
      onClick={onClose}
    >
      <div
        className="animate-fade-in w-full max-w-2xl rounded-t-2xl border-t border-ink-700 bg-ink-900 p-4"
        style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-ink-500">待ち時間の通知</p>
            <h2 className="truncate text-base font-bold">{facility}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="shrink-0 rounded-full px-2 py-1 text-ink-500 hover:bg-ink-800"
          >
            ×
          </button>
        </div>

        <p className="mt-3 text-xs text-ink-500">この時間以下になったら知らせる</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {ALERT_THRESHOLDS.map((threshold) => {
            const active = current?.threshold === threshold;
            return (
              <button
                key={threshold}
                type="button"
                aria-pressed={active}
                onClick={() => void choose(threshold)}
                className={`rounded-xl border py-2.5 text-sm font-semibold transition-colors ${
                  active
                    ? "border-white bg-white text-ink-950"
                    : "border-ink-700 bg-ink-800 text-ink-200 hover:border-ink-500"
                }`}
              >
                {threshold}分
              </button>
            );
          })}
        </div>

        {current ? (
          <button
            type="button"
            onClick={() => {
              removeRule({ park, facility });
              onClose();
            }}
            className="mt-3 w-full rounded-xl border border-ink-700 py-2.5 text-sm text-ink-200 hover:bg-ink-800"
          >
            通知を解除する
          </button>
        ) : null}

        {current && permission === "denied" ? (
          <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
            ブラウザの通知がブロックされています。サイトの設定で通知を許可すると、端末の通知として届きます。
            許可しない場合も、アプリを開いているあいだは画面上でお知らせします。
          </p>
        ) : null}

        {current && permission === "unsupported" ? (
          <p className="mt-3 rounded-lg border border-ink-700 px-3 py-2 text-[11px] text-ink-500">
            このブラウザは通知に対応していません。アプリを開いているあいだ画面上でお知らせします。
          </p>
        ) : null}

        <p className="mt-3 text-[11px] leading-relaxed text-ink-500">
          通知はアプリを開いているあいだに判定されます。画面を閉じているあいだは届きません。
        </p>
      </div>
    </div>
  );
}
