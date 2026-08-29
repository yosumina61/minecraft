"use client";

import { useMemo } from "react";
import FacilityCard from "./FacilityCard";
import PageHeader from "./PageHeader";
import { useFavorites } from "@/hooks/useFavorites";
import { useWaitTimes } from "@/hooks/useWaitTimes";
import { formatClock } from "@/lib/format";

export default function FavoritesBoard() {
  // 両パークを同時に監視する（お気に入りはパークをまたぐため）
  const tdl = useWaitTimes("tdl");
  const tds = useWaitTimes("tds");
  const { favorites, isFavorite, toggle, ready } = useFavorites();

  const facilities = useMemo(() => {
    const all = [...(tdl.snapshot?.facilities ?? []), ...(tds.snapshot?.facilities ?? [])];
    return all
      .filter((f) => favorites.includes(f.name))
      .sort((a, b) => (b.standbyMinutes ?? -1) - (a.standbyMinutes ?? -1));
  }, [tdl.snapshot, tds.snapshot, favorites]);

  const loading = tdl.loading || tds.loading;
  const fetchedAt = tdl.snapshot?.fetchedAt ?? tds.snapshot?.fetchedAt;
  const missing = favorites.filter((name) => !facilities.some((f) => f.name === name));

  return (
    <main>
      <PageHeader
        title="お気に入り"
        subtitle={
          fetchedAt && !loading ? `${formatClock(fetchedAt)} 時点` : "登録した施設をまとめて表示"
        }
      />

      {!ready ? null : favorites.length === 0 ? (
        <p className="px-6 pt-10 text-center text-sm leading-relaxed text-ink-500">
          お気に入りはまだありません。
          <br />
          待ち時間やショーの一覧で ☆ をタップすると、ここにまとめて表示されます。
        </p>
      ) : (
        <>
          {facilities.length > 0 ? (
            <ul className="space-y-2 px-4 pt-2">
              {facilities.map((facility) => (
                <FacilityCard
                  key={facility.id}
                  facility={facility}
                  isFavorite={isFavorite(facility.name)}
                  onToggleFavorite={() => toggle(facility.name)}
                  showPark
                />
              ))}
            </ul>
          ) : null}

          {missing.length > 0 && !loading ? (
            <div className="px-4 pt-4">
              <h2 className="mb-2 text-xs font-semibold text-ink-500">
                本日データが見つからない施設
              </h2>
              <ul className="space-y-2">
                {missing.map((name) => (
                  <li
                    key={name}
                    className="flex items-center justify-between rounded-2xl border border-dashed border-ink-700/60 px-3 py-2.5 text-sm text-ink-500"
                  >
                    <span className="truncate">{name}</span>
                    <button
                      type="button"
                      onClick={() => toggle(name)}
                      className="shrink-0 text-xs text-ink-500 underline underline-offset-2 hover:text-ink-200"
                    >
                      削除
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      )}
    </main>
  );
}
