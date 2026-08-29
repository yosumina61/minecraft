"use client";

import { formatClock } from "@/lib/format";
import type { WaitTimeSnapshot } from "@/lib/types";

export default function StatusBar({
  snapshot,
  loading,
  error,
  onRefresh,
}: {
  snapshot: WaitTimeSnapshot | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}) {
  return (
    <div className="px-4">
      <div className="flex items-center justify-between gap-2 text-[11px] text-ink-500">
        <span>
          {loading
            ? "更新中…"
            : snapshot
              ? `${formatClock(snapshot.fetchedAt)} 時点${snapshot.source === "mock" ? "（サンプルデータ）" : ""}`
              : "—"}
        </span>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="rounded-full border border-ink-700/60 px-3 py-1 text-ink-200 transition-colors hover:bg-ink-800 disabled:opacity-50"
        >
          再読み込み
        </button>
      </div>

      {snapshot?.notice ? (
        <p className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
          {snapshot.notice}
        </p>
      ) : null}

      {error ? (
        <p className="mt-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[11px] text-red-200">
          {error}
        </p>
      ) : null}
    </div>
  );
}
