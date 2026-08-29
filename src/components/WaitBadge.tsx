import { STATUS_LABEL, formatWait, waitLevel } from "@/lib/format";
import type { OperatingStatus } from "@/lib/types";

const LEVEL_CLASS: Record<string, string> = {
  low: "bg-wait-low/15 text-wait-low border-wait-low/30",
  medium: "bg-wait-medium/15 text-wait-medium border-wait-medium/30",
  high: "bg-wait-high/15 text-wait-high border-wait-high/30",
  extreme: "bg-wait-extreme/15 text-wait-extreme border-wait-extreme/30",
  none: "bg-ink-800 text-ink-200 border-ink-700",
};

export default function WaitBadge({
  minutes,
  status,
}: {
  minutes: number | null;
  status: OperatingStatus;
}) {
  const level = waitLevel(minutes);
  const label = formatWait(minutes, status);
  return (
    <div
      className={`flex min-w-[4.5rem] shrink-0 flex-col items-center justify-center rounded-xl border px-2 py-1.5 ${LEVEL_CLASS[level]}`}
      aria-label={minutes !== null ? `待ち時間 ${minutes}分` : STATUS_LABEL[status]}
    >
      {minutes !== null ? (
        <>
          <span className="text-xl leading-none font-bold tabular-nums">{minutes}</span>
          <span className="text-[10px] leading-tight">分待ち</span>
        </>
      ) : (
        <span className="text-xs leading-tight font-medium">{label}</span>
      )}
    </div>
  );
}
