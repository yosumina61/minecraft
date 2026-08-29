"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { slotLabel } from "@/lib/history/analyze";
import type { ForecastPoint, SeriesPoint, TypicalPoint } from "@/lib/history/types";

/**
 * 待ち時間の推移グラフ。
 *
 * 系列は2本（本日の実測 / 平年の傾向）。予測は「本日」と同じ色の破線で、
 * 同じ対象の確度の低い続きであることを色ではなく線種で示している。
 * 配色は dark surface (#101728) に対して検証済み
 * (CVD ΔE 26.8 / 通常視 ΔE 31.8 / コントラスト 3:1 以上)。
 */
const COLORS = {
  today: "#3987e5",
  typical: "#d95926",
} as const;

const SURFACE = "#101728";
const GRID = "#243049";
const TEXT_SECONDARY = "#cbd5e1";
const TEXT_MUTED = "#64748b";

const PAD = { top: 14, right: 46, bottom: 24, left: 34 };
const HEIGHT = 190;
/** これ以上スロットが離れていたら線をつながない（閉園時間帯をまたがないように） */
const MAX_GAP_SLOTS = 2;

interface Props {
  today: SeriesPoint[];
  typical: TypicalPoint[];
  forecast: ForecastPoint[];
}

type Row = { slot: number; today?: number; typical?: number; forecast?: number };

/** 連続していない区間で分割したうえで SVG のパス文字列にする */
function toPaths(points: { x: number; y: number; slot: number }[]): string[] {
  const paths: string[] = [];
  let current: string[] = [];
  let previousSlot: number | null = null;

  for (const point of points) {
    const broken = previousSlot !== null && point.slot - previousSlot > MAX_GAP_SLOTS;
    if (broken && current.length) {
      paths.push(current.join(" "));
      current = [];
    }
    current.push(`${current.length ? "L" : "M"}${point.x.toFixed(1)},${point.y.toFixed(1)}`);
    previousSlot = point.slot;
  }
  if (current.length) paths.push(current.join(" "));
  return paths;
}

function niceMax(value: number): number {
  if (value <= 30) return 30;
  const step = value > 180 ? 30 : 15;
  return Math.ceil(value / step) * step;
}

export default function WaitChart({ today, typical, forecast }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  const [activeSlot, setActiveSlot] = useState<number | null>(null);

  useLayoutEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    setWidth(element.clientWidth);
    return () => observer.disconnect();
  }, []);

  const rows = useMemo<Row[]>(() => {
    const bySlot = new Map<number, Row>();
    const upsert = (slot: number, patch: Partial<Row>) =>
      bySlot.set(slot, { slot, ...bySlot.get(slot), ...patch });
    for (const p of typical) upsert(p.slot, { typical: p.median });
    for (const p of forecast) upsert(p.slot, { forecast: p.minutes });
    for (const p of today) upsert(p.slot, { today: p.minutes });
    return [...bySlot.values()].sort((a, b) => a.slot - b.slot);
  }, [today, typical, forecast]);

  const scale = useMemo(() => {
    const slots = rows.map((r) => r.slot);
    const minSlot = slots.length ? Math.min(...slots) : 32;
    const maxSlot = slots.length ? Math.max(...slots) : 88;
    const values = rows.flatMap((r) => [r.today, r.typical, r.forecast].filter((v): v is number => v !== undefined));
    const maxValue = niceMax(values.length ? Math.max(...values) : 30);
    const innerWidth = Math.max(1, width - PAD.left - PAD.right);
    const innerHeight = HEIGHT - PAD.top - PAD.bottom;
    const span = Math.max(1, maxSlot - minSlot);

    return {
      minSlot,
      maxSlot,
      maxValue,
      x: (slot: number) => PAD.left + ((slot - minSlot) / span) * innerWidth,
      y: (minutes: number) => PAD.top + innerHeight - (minutes / maxValue) * innerHeight,
      slotAt: (px: number) => Math.round(minSlot + ((px - PAD.left) / innerWidth) * span),
    };
  }, [rows, width]);

  const series = useMemo(() => {
    const build = (key: "today" | "typical" | "forecast") =>
      toPaths(
        rows
          .filter((r) => r[key] !== undefined)
          .map((r) => ({ slot: r.slot, x: scale.x(r.slot), y: scale.y(r[key] as number) })),
      );
    return { today: build("today"), typical: build("typical"), forecast: build("forecast") };
  }, [rows, scale]);

  const latest = useMemo(() => (today.length ? today[today.length - 1] : null), [today]);
  const peak = useMemo(
    () => today.reduce<SeriesPoint | null>((max, p) => (!max || p.minutes > max.minutes ? p : max), null),
    [today],
  );

  const activeRow = activeSlot === null ? null : (rows.find((r) => r.slot === activeSlot) ?? null);

  const pick = useCallback(
    (clientX: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect || rows.length === 0) return;
      const slot = scale.slotAt(clientX - rect.left);
      // 実データのあるスロットに吸着させる（読み手は時刻を狙うので、線を狙わせない）
      const nearest = rows.reduce((best, row) =>
        Math.abs(row.slot - slot) < Math.abs(best.slot - slot) ? row : best,
      );
      setActiveSlot(nearest.slot);
    },
    [rows, scale],
  );

  const step = useCallback(
    (direction: 1 | -1) => {
      if (rows.length === 0) return;
      const index = rows.findIndex((r) => r.slot === activeSlot);
      const next = index === -1 ? rows.length - 1 : Math.min(rows.length - 1, Math.max(0, index + direction));
      setActiveSlot(rows[next].slot);
    },
    [rows, activeSlot],
  );

  // 系列が切り替わったときに、消えたスロットを指したままにしない
  useEffect(() => {
    setActiveSlot((slot) => (slot !== null && rows.some((r) => r.slot === slot) ? slot : null));
  }, [rows]);

  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-ink-700/60 px-3 py-6 text-center text-xs text-ink-500">
        まだ履歴がありません。しばらく使うと推移と予測が表示されます。
      </p>
    );
  }

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(scale.maxValue * r));
  const xTicks = rows
    .map((r) => r.slot)
    .filter((slot) => slot % 8 === 0 && slot >= scale.minSlot && slot <= scale.maxSlot);

  return (
    <figure className="m-0">
      <div ref={containerRef} className="relative w-full">
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label="待ち時間の推移グラフ。詳細は下の表で確認できます。"
          tabIndex={0}
          className="touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60"
          onPointerMove={(e) => pick(e.clientX)}
          onPointerDown={(e) => pick(e.clientX)}
          onPointerLeave={() => setActiveSlot(null)}
          onBlur={() => setActiveSlot(null)}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
            if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
          }}
        >
          {yTicks.map((value) => (
            <g key={value}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={scale.y(value)}
                y2={scale.y(value)}
                stroke={GRID}
                strokeWidth={1}
              />
              <text
                x={PAD.left - 6}
                y={scale.y(value) + 3}
                textAnchor="end"
                fontSize={9}
                fill={TEXT_MUTED}
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {value}
              </text>
            </g>
          ))}

          {xTicks.map((slot) => (
            <text
              key={slot}
              x={scale.x(slot)}
              y={HEIGHT - 8}
              textAnchor="middle"
              fontSize={9}
              fill={TEXT_MUTED}
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {slotLabel(slot)}
            </text>
          ))}

          {series.typical.map((d, i) => (
            <path
              key={`typical-${i}`}
              d={d}
              fill="none"
              stroke={COLORS.typical}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {series.forecast.map((d, i) => (
            <path
              key={`forecast-${i}`}
              d={d}
              fill="none"
              stroke={COLORS.today}
              strokeWidth={2}
              strokeDasharray="4 4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {series.today.map((d, i) => (
            <path
              key={`today-${i}`}
              d={d}
              fill="none"
              stroke={COLORS.today}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {activeRow ? (
            <g>
              <line
                x1={scale.x(activeRow.slot)}
                x2={scale.x(activeRow.slot)}
                y1={PAD.top}
                y2={HEIGHT - PAD.bottom}
                stroke={TEXT_MUTED}
                strokeWidth={1}
              />
              {(["today", "forecast", "typical"] as const).map((key) =>
                activeRow[key] === undefined ? null : (
                  <circle
                    key={key}
                    cx={scale.x(activeRow.slot)}
                    cy={scale.y(activeRow[key] as number)}
                    r={4}
                    fill={key === "typical" ? COLORS.typical : COLORS.today}
                    stroke={SURFACE}
                    strokeWidth={2}
                  />
                ),
              )}
            </g>
          ) : null}

          {/* 直近の実測値。予測の破線と重ならないよう、ラベルは点の上に置く */}
          {latest ? (
            <>
              <circle
                cx={scale.x(latest.slot)}
                cy={scale.y(latest.minutes)}
                r={4}
                fill={COLORS.today}
                stroke={SURFACE}
                strokeWidth={2}
              />
              <text
                x={Math.min(scale.x(latest.slot) + 8, width - 4)}
                y={scale.y(latest.minutes) - 8}
                fontSize={10}
                fill={TEXT_SECONDARY}
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {latest.minutes}分
              </text>
            </>
          ) : null}
        </svg>

        {activeRow ? (
          <div
            role="status"
            className="pointer-events-none absolute top-1 rounded-lg border border-ink-700 bg-ink-950/95 px-2 py-1.5 text-[11px] shadow-lg"
            style={{
              left: Math.min(Math.max(scale.x(activeRow.slot) - 52, 2), Math.max(2, width - 108)),
              width: 106,
            }}
          >
            <p className="mb-1 text-ink-500 tabular-nums">{slotLabel(activeRow.slot)}</p>
            {(
              [
                ["today", "今日", COLORS.today],
                ["forecast", "予測", COLORS.today],
                ["typical", "平年", COLORS.typical],
              ] as const
            ).map(([key, label, color]) =>
              activeRow[key] === undefined ? null : (
                <p key={key} className="flex items-center gap-1.5">
                  <span
                    aria-hidden
                    className="inline-block h-0.5 w-3 shrink-0 rounded"
                    style={{
                      backgroundColor: color,
                      backgroundImage:
                        key === "forecast"
                          ? `repeating-linear-gradient(90deg, ${color} 0 3px, transparent 3px 5px)`
                          : undefined,
                    }}
                  />
                  <span className="font-semibold tabular-nums">{activeRow[key]}分</span>
                  <span className="text-ink-500">{label}</span>
                </p>
              ),
            )}
          </div>
        ) : null}
      </div>

      <figcaption className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-500">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-0.5 w-4 rounded" style={{ backgroundColor: COLORS.today }} />
          今日の実測
        </span>
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="inline-block h-0.5 w-4 rounded"
            style={{
              backgroundImage: `repeating-linear-gradient(90deg, ${COLORS.today} 0 4px, transparent 4px 7px)`,
            }}
          />
          予測
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-0.5 w-4 rounded" style={{ backgroundColor: COLORS.typical }} />
          平年の傾向
        </span>
        {peak ? <span>本日のピーク {peak.minutes}分（{slotLabel(peak.slot)}）</span> : null}
      </figcaption>

      <details className="mt-2">
        <summary className="cursor-pointer text-[11px] text-ink-500">数値を表で見る</summary>
        <div className="mt-2 max-h-56 overflow-auto rounded-lg border border-ink-700/60">
          <table className="w-full text-[11px] tabular-nums">
            <thead className="sticky top-0 bg-ink-800 text-ink-200">
              <tr>
                <th scope="col" className="px-2 py-1 text-left font-medium">時刻</th>
                <th scope="col" className="px-2 py-1 text-right font-medium">今日</th>
                <th scope="col" className="px-2 py-1 text-right font-medium">予測</th>
                <th scope="col" className="px-2 py-1 text-right font-medium">平年</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.slot} className="border-t border-ink-800">
                  <th scope="row" className="px-2 py-1 text-left font-normal text-ink-500">
                    {slotLabel(row.slot)}
                  </th>
                  <td className="px-2 py-1 text-right">{row.today ?? "—"}</td>
                  <td className="px-2 py-1 text-right">{row.forecast ?? "—"}</td>
                  <td className="px-2 py-1 text-right">{row.typical ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
