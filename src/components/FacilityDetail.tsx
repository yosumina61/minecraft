"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import AlertButton from "./AlertButton";
import FavoriteButton from "./FavoriteButton";
import WaitBadge from "./WaitBadge";
import WaitChart from "./WaitChart";
import { useAlertRules } from "@/hooks/useAlertRules";
import { useFavorites } from "@/hooks/useFavorites";
import { useWaitTimes } from "@/hooks/useWaitTimes";
import { slotLabel } from "@/lib/history/analyze";
import type { FacilityHistory } from "@/lib/history/types";
import { STATUS_LABEL, formatClock } from "@/lib/format";
import { PARKS } from "@/lib/parks";
import type { ParkId } from "@/lib/types";

/** 平年比を「平年より18%混んでいます」のような文にする */
function describeFactor(factor: number | null): string | null {
  if (factor === null) return null;
  const percent = Math.round(Math.abs(factor - 1) * 100);
  if (percent < 8) return "平年並みの混み具合です";
  return factor > 1 ? `平年より${percent}%混んでいます` : `平年より${percent}%空いています`;
}

export default function FacilityDetail({ park, facility }: { park: ParkId; facility: string }) {
  const { snapshot, loading } = useWaitTimes(park);
  const { isFavorite, toggle } = useFavorites();
  const { findRule } = useAlertRules();
  const [history, setHistory] = useState<FacilityHistory | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const current = snapshot?.facilities.find((f) => f.name === facility) ?? null;
  const parkMeta = PARKS.find((p) => p.id === park);
  const rule = findRule({ park, facility });

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(
          `/api/history?park=${park}&facility=${encodeURIComponent(facility)}`,
          { cache: "no-store" },
        );
        if (!res.ok) throw new Error(`履歴の取得に失敗しました (${res.status})`);
        const data = (await res.json()) as FacilityHistory;
        if (!cancelled) setHistory(data);
      } catch (error) {
        if (!cancelled) setHistoryError((error as Error).message);
      }
    };
    void load();
    // 待ち時間の更新に合わせて履歴も取り直す
    const timer = setInterval(() => void load(), 60_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [park, facility]);

  /** これからの予測から「ピーク」と「狙い目」を拾う */
  const outlook = useMemo(() => {
    const points = history?.forecast ?? [];
    if (points.length < 2) return null;
    const peak = points.reduce((max, p) => (p.minutes > max.minutes ? p : max));
    const best = points.reduce((min, p) => (p.minutes < min.minutes ? p : min));
    return { peak, best };
  }, [history]);

  const factorText = describeFactor(history?.factor ?? null);

  return (
    <main className="pb-6">
      <div className="flex items-center gap-1 px-2 pt-4">
        <Link
          href="/"
          className="rounded-full px-3 py-2 text-sm text-ink-200 hover:bg-ink-800"
          aria-label="待ち時間一覧へ戻る"
        >
          ← 戻る
        </Link>
      </div>

      <header className="px-4 pt-2">
        <p className="text-[11px]" style={{ color: parkMeta?.accent }}>
          {parkMeta?.name}
          {current?.area ? ` ・ ${current.area}` : ""}
        </p>
        <h1 className="mt-1 text-xl font-bold">{facility}</h1>
      </header>

      <section className="mt-4 px-4">
        <div className="flex items-center gap-3 rounded-2xl border border-ink-700/60 bg-ink-900 p-3">
          {current ? (
            <WaitBadge minutes={current.standbyMinutes} status={current.status} />
          ) : (
            <div className="min-w-[4.5rem] rounded-xl border border-ink-700 bg-ink-800 px-2 py-3 text-center text-xs text-ink-500">
              {loading ? "…" : "—"}
            </div>
          )}

          <div className="min-w-0 flex-1 text-[11px] text-ink-500">
            {current ? (
              <>
                <p>{STATUS_LABEL[current.status]}</p>
                {current.operatingHours ? <p className="mt-0.5">{current.operatingHours}</p> : null}
                {snapshot ? <p className="mt-0.5">{formatClock(snapshot.fetchedAt)} 時点</p> : null}
              </>
            ) : (
              <p>{loading ? "読み込み中…" : "本日のデータがありません"}</p>
            )}
          </div>

          <AlertButton park={park} facility={facility} />
          <FavoriteButton
            active={isFavorite(facility)}
            onToggle={() => toggle(facility)}
            label={facility}
          />
        </div>

        {rule ? (
          <p className="mt-2 text-[11px] text-emerald-300">
            {rule.threshold}分以下になったら通知します
          </p>
        ) : null}
      </section>

      <section className="mt-5 px-4">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold">待ち時間の推移</h2>
          {history && history.sampleDays > 0 ? (
            <span className="text-[11px] text-ink-500">
              {history.dayType === "weekend" ? "土日" : "平日"}
              {history.sampleDays}日ぶんの傾向
            </span>
          ) : null}
        </div>

        {historyError ? (
          <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-[11px] text-red-200">
            {historyError}
          </p>
        ) : history ? (
          <WaitChart today={history.today} typical={history.typical} forecast={history.forecast} />
        ) : (
          <div className="h-[190px] animate-pulse rounded-xl bg-ink-900" />
        )}
      </section>

      {factorText || outlook ? (
        <section className="mt-5 px-4">
          <h2 className="mb-2 text-sm font-semibold">今日の見通し</h2>
          <ul className="space-y-2 text-sm">
            {factorText ? (
              <li className="rounded-xl border border-ink-700/60 bg-ink-900 px-3 py-2.5">{factorText}</li>
            ) : null}
            {outlook ? (
              <>
                <li className="rounded-xl border border-ink-700/60 bg-ink-900 px-3 py-2.5">
                  このあとのピークは <strong>{slotLabel(outlook.peak.slot)}</strong> ごろ・
                  <strong className="tabular-nums">{outlook.peak.minutes}分</strong>
                </li>
                <li className="rounded-xl border border-ink-700/60 bg-ink-900 px-3 py-2.5">
                  狙い目は <strong>{slotLabel(outlook.best.slot)}</strong> ごろ・
                  <strong className="tabular-nums">{outlook.best.minutes}分</strong>
                </li>
              </>
            ) : null}
          </ul>
          <p className="mt-2 text-[11px] leading-relaxed text-ink-500">
            予測は「同じ曜日区分の過去の中央値 × 本日の混み具合」で計算した目安です。
            天候・イベント・運営状況で大きく変わります。
          </p>
        </section>
      ) : history && history.sampleDays === 0 ? (
        <section className="mt-5 px-4">
          <p className="rounded-xl border border-dashed border-ink-700/60 px-3 py-4 text-center text-xs leading-relaxed text-ink-500">
            混雑予測には過去の履歴が必要です。
            <br />
            アプリを使い続けるか、定期実行（npm run collect）で履歴が溜まると表示されます。
          </p>
        </section>
      ) : null}

    </main>
  );
}
