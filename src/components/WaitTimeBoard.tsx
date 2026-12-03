"use client";

import { useMemo, useState } from "react";
import Chips, { type Chip } from "./Chips";
import FacilityCard from "./FacilityCard";
import PageHeader from "./PageHeader";
import ParkSwitcher from "./ParkSwitcher";
import ParkTrendTile from "./ParkTrendTile";
import StatusBar from "./StatusBar";
import { useFavorites } from "@/hooks/useFavorites";
import { useWaitTimes } from "@/hooks/useWaitTimes";
import type { FacilityKind, ParkId } from "@/lib/types";

type KindFilter = FacilityKind | "all";
type SortKey = "wait-desc" | "wait-asc" | "area" | "name";

const KIND_CHIPS: Chip<KindFilter>[] = [
  { id: "all", label: "すべて" },
  { id: "attraction", label: "アトラクション" },
  { id: "greeting", label: "グリーティング" },
  { id: "restaurant", label: "レストラン" },
];

const SORT_CHIPS: Chip<SortKey>[] = [
  { id: "wait-desc", label: "待ち時間が長い順" },
  { id: "wait-asc", label: "短い順" },
  { id: "area", label: "エリア順" },
  { id: "name", label: "名前順" },
];

export default function WaitTimeBoard() {
  const [park, setPark] = useState<ParkId>("tdl");
  const [kind, setKind] = useState<KindFilter>("attraction");
  const [sort, setSort] = useState<SortKey>("wait-desc");
  const [query, setQuery] = useState("");
  const [operatingOnly, setOperatingOnly] = useState(false);

  const { snapshot, loading, error, refresh } = useWaitTimes(park);
  const { isFavorite, toggle } = useFavorites();

  const facilities = useMemo(() => {
    const all = snapshot?.facilities ?? [];
    const needle = query.trim().toLowerCase();
    const filtered = all.filter((f) => {
      if (f.kind === "show") return false; // ショーは専用タブで扱う
      if (kind !== "all" && f.kind !== kind) return false;
      if (operatingOnly && f.status !== "operating") return false;
      if (needle && !`${f.name} ${f.area ?? ""}`.toLowerCase().includes(needle)) return false;
      return true;
    });

    const byWait = (value: number | null, fallback: number) => value ?? fallback;
    return filtered.sort((a, b) => {
      switch (sort) {
        case "wait-desc":
          return byWait(b.standbyMinutes, -1) - byWait(a.standbyMinutes, -1);
        case "wait-asc":
          return byWait(a.standbyMinutes, 9999) - byWait(b.standbyMinutes, 9999);
        case "area":
          return (a.area ?? "").localeCompare(b.area ?? "", "ja") || a.name.localeCompare(b.name, "ja");
        default:
          return a.name.localeCompare(b.name, "ja");
      }
    });
  }, [snapshot, kind, sort, query, operatingOnly]);

  const stats = useMemo(() => {
    const operating = facilities.filter((f) => f.standbyMinutes !== null);
    if (operating.length === 0) return null;
    const total = operating.reduce((sum, f) => sum + (f.standbyMinutes ?? 0), 0);
    return {
      count: operating.length,
      average: Math.round(total / operating.length),
      max: Math.max(...operating.map((f) => f.standbyMinutes ?? 0)),
    };
  }, [facilities]);

  return (
    <main>
      <PageHeader
        title="待ち時間"
        subtitle={stats ? `運営中 ${stats.count}件・平均 ${stats.average}分・最長 ${stats.max}分` : "現在の待ち時間"}
      />

      <div className="space-y-3 px-4 pb-3">
        <ParkSwitcher value={park} onChange={setPark} />

        <ParkTrendTile trend={snapshot?.trend} />

        <label className="block">
          <span className="sr-only">施設名で検索</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="施設名・エリアで検索"
            className="w-full rounded-xl border border-ink-700/60 bg-ink-900 px-3 py-2 text-sm outline-none placeholder:text-ink-500 focus:border-ink-500"
          />
        </label>

        <Chips chips={KIND_CHIPS} value={kind} onChange={setKind} ariaLabel="施設の種別" />
        <Chips chips={SORT_CHIPS} value={sort} onChange={setSort} ariaLabel="並び替え" />

        <label className="flex items-center gap-2 text-xs text-ink-200">
          <input
            type="checkbox"
            checked={operatingOnly}
            onChange={(e) => setOperatingOnly(e.target.checked)}
            className="size-4 accent-sky-400"
          />
          運営中のみ表示
        </label>
      </div>

      <StatusBar snapshot={snapshot} loading={loading} error={error} onRefresh={refresh} />

      {loading && !snapshot ? (
        <ul className="space-y-2 px-4 pt-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <li key={i} className="h-[70px] animate-pulse rounded-2xl bg-ink-900" />
          ))}
        </ul>
      ) : facilities.length === 0 ? (
        <p className="px-4 pt-8 text-center text-sm text-ink-500">
          条件に合う施設がありません。フィルターを変えてみてください。
        </p>
      ) : (
        <ul className="space-y-2 px-4 pt-3">
          {facilities.map((facility) => (
            <FacilityCard
              key={facility.id}
              facility={facility}
              isFavorite={isFavorite(facility.name)}
              onToggleFavorite={() => toggle(facility.name)}
            />
          ))}
        </ul>
      )}
    </main>
  );
}
