"use client";

import Link from "next/link";
import { useMemo } from "react";
import FacilityCard from "./FacilityCard";
import PageHeader from "./PageHeader";
import { useAlertRules } from "@/hooks/useAlertRules";
import { useFavorites } from "@/hooks/useFavorites";
import { useWaitTimes } from "@/hooks/useWaitTimes";
import { formatClock } from "@/lib/format";
import { PARKS } from "@/lib/parks";

export default function FavoritesBoard() {
  // 両パークを同時に監視する（お気に入りはパークをまたぐため）
  const tdl = useWaitTimes("tdl");
  const tds = useWaitTimes("tds");
  const { favorites, isFavorite, toggle, ready } = useFavorites();
  const { rules, removeRule } = useAlertRules();

  const allFacilities = useMemo(
    () => [...(tdl.snapshot?.facilities ?? []), ...(tds.snapshot?.facilities ?? [])],
    [tdl.snapshot, tds.snapshot],
  );

  const facilities = useMemo(() => {
    return allFacilities
      .filter((f) => favorites.includes(f.name))
      .sort((a, b) => (b.standbyMinutes ?? -1) - (a.standbyMinutes ?? -1));
  }, [allFacilities, favorites]);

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

      {rules.length > 0 ? (
        <section className="px-4 pb-2">
          <h2 className="mb-2 text-xs font-semibold text-ink-500">通知を設定中</h2>
          <ul className="space-y-2">
            {rules.map((rule) => {
              const facility = allFacilities.find(
                (f) => f.park === rule.park && f.name === rule.facility,
              );
              const park = PARKS.find((p) => p.id === rule.park);
              return (
                <li
                  key={`${rule.park}:${rule.facility}`}
                  className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 px-3 py-2.5"
                >
                  <span aria-hidden className="text-base">🔔</span>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/facility/${rule.park}/${encodeURIComponent(rule.facility)}`}
                      className="block truncate text-sm font-semibold hover:underline"
                    >
                      {rule.facility}
                    </Link>
                    <p className="text-[11px] text-ink-500">
                      <span style={{ color: park?.accent }}>{park?.shortName}</span>
                      {" ・ "}
                      {rule.threshold}分以下で通知
                      {facility?.standbyMinutes !== null && facility?.standbyMinutes !== undefined
                        ? ` ・ いま ${facility.standbyMinutes}分`
                        : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeRule(rule)}
                    className="shrink-0 text-xs text-ink-500 underline underline-offset-2 hover:text-ink-200"
                  >
                    解除
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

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
