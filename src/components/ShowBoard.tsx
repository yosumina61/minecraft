"use client";

import { useEffect, useMemo, useState } from "react";
import PageHeader from "./PageHeader";
import ParkSwitcher from "./ParkSwitcher";
import StatusBar from "./StatusBar";
import FavoriteButton from "./FavoriteButton";
import { useFavorites } from "@/hooks/useFavorites";
import { useWaitTimes } from "@/hooks/useWaitTimes";
import { STATUS_LABEL, currentTimeInTokyo, minutesUntil, nextShowTime } from "@/lib/format";
import type { ParkId } from "@/lib/types";

export default function ShowBoard() {
  const [park, setPark] = useState<ParkId>("tdl");
  const { snapshot, loading, error, refresh } = useWaitTimes(park);
  const { isFavorite, toggle } = useFavorites();

  // 「次の回まであと◯分」を1分ごとに更新する
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setNow(currentTimeInTokyo());
    tick();
    const timer = setInterval(tick, 60_000);
    return () => clearInterval(timer);
  }, []);

  const shows = useMemo(() => {
    const list = (snapshot?.facilities ?? []).filter(
      (f) => f.kind === "show" || (f.showTimes?.length ?? 0) > 0,
    );
    return list.sort((a, b) => {
      const an = now ? nextShowTime(a.showTimes?.map((t) => t.time) ?? [], now) : null;
      const bn = now ? nextShowTime(b.showTimes?.map((t) => t.time) ?? [], now) : null;
      if (an && bn) return an.localeCompare(bn);
      if (an) return -1;
      if (bn) return 1;
      return a.name.localeCompare(b.name, "ja");
    });
  }, [snapshot, now]);

  return (
    <main>
      <PageHeader title="ショー・パレード" subtitle="本日の公演スケジュール" />

      <div className="px-4 pb-3">
        <ParkSwitcher value={park} onChange={setPark} />
      </div>

      <StatusBar snapshot={snapshot} loading={loading} error={error} onRefresh={refresh} />

      {loading && !snapshot ? (
        <ul className="space-y-2 px-4 pt-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <li key={i} className="h-24 animate-pulse rounded-2xl bg-ink-900" />
          ))}
        </ul>
      ) : shows.length === 0 ? (
        <p className="px-4 pt-8 text-center text-sm text-ink-500">
          公演情報がありません。パークの運営時間外の可能性があります。
        </p>
      ) : (
        <ul className="space-y-2 px-4 pt-3">
          {shows.map((show) => {
            const times = show.showTimes?.map((t) => t.time) ?? [];
            const next = now ? nextShowTime(times, now) : null;
            const remaining = next && now ? minutesUntil(next, now) : null;
            return (
              <li
                key={show.id}
                className="animate-fade-in rounded-2xl border border-ink-700/60 bg-ink-900 p-3"
              >
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{show.name}</p>
                    <p className="mt-0.5 text-[11px] text-ink-500">
                      {show.area ?? ""}
                      {show.status !== "operating" ? ` ・ ${STATUS_LABEL[show.status]}` : ""}
                    </p>
                  </div>
                  <FavoriteButton
                    active={isFavorite(show.name)}
                    onToggle={() => toggle(show.name)}
                    label={show.name}
                  />
                </div>

                {next ? (
                  <p className="mt-2 text-xs text-sky-300">
                    次の回 {next}
                    {remaining !== null ? `（あと${remaining}分）` : ""}
                  </p>
                ) : times.length > 0 ? (
                  <p className="mt-2 text-xs text-ink-500">本日の公演は終了しました</p>
                ) : null}

                {times.length > 0 ? (
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {times.map((time) => {
                      const done = now ? minutesUntil(time, now) === null : false;
                      return (
                        <li
                          key={time}
                          className={`rounded-lg border px-2 py-1 text-xs tabular-nums ${
                            time === next
                              ? "border-sky-400/60 bg-sky-400/15 text-sky-200"
                              : done
                                ? "border-ink-700/60 text-ink-500 line-through"
                                : "border-ink-700/60 text-ink-200"
                          }`}
                        >
                          {time}
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
