"use client";

import type { ParkTrend } from "@/lib/history/types";

/**
 * パーク全体の混雑度。
 * 色は状態（空いている〜非常に混雑）を表すステータス色で、必ず文言と併記する。
 */
const LEVELS = [
  { max: 0.85, label: "空いています", color: "#0ca30c" },
  { max: 1.15, label: "平年並み", color: "#fab219" },
  { max: 1.4, label: "混んでいます", color: "#ec835a" },
  { max: Infinity, label: "非常に混雑", color: "#d03b3b" },
] as const;

function signedPercent(factor: number): string {
  const percent = Math.round((factor - 1) * 100);
  if (percent === 0) return "±0%";
  return `${percent > 0 ? "+" : ""}${percent}%`;
}

export default function ParkTrendTile({ trend }: { trend: ParkTrend | undefined }) {
  if (!trend || trend.factor === null || trend.averageTypical === null) {
    return (
      <p className="rounded-xl border border-dashed border-ink-700/60 px-3 py-2 text-[11px] text-ink-500">
        混雑度は履歴が溜まると表示されます（現在 {trend?.sampleDays ?? 0} 日ぶん）
      </p>
    );
  }

  const level = LEVELS.find((l) => trend.factor! < l.max) ?? LEVELS[LEVELS.length - 1];

  return (
    <div className="flex items-center gap-3 rounded-xl border border-ink-700/60 bg-ink-900 px-3 py-2.5">
      <span
        aria-hidden
        className="h-8 w-1 shrink-0 rounded-full"
        style={{ backgroundColor: level.color }}
      />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] text-ink-500">本日の混雑度</p>
        <p className="text-sm font-semibold">
          {level.label}
          <span className="ml-2 font-normal text-ink-200">平年比 {signedPercent(trend.factor)}</span>
        </p>
      </div>
      <p className="shrink-0 text-right text-[11px] text-ink-500 tabular-nums">
        平均 {trend.averageNow}分
        <br />
        平年 {trend.averageTypical}分
      </p>
    </div>
  );
}
