"use client";

import Link from "next/link";
import AlertButton from "./AlertButton";
import FavoriteButton from "./FavoriteButton";
import WaitBadge from "./WaitBadge";
import { useAlertRules } from "@/hooks/useAlertRules";
import { PARKS } from "@/lib/parks";
import type { Facility } from "@/lib/types";

export default function FacilityCard({
  facility,
  isFavorite,
  onToggleFavorite,
  showPark = false,
}: {
  facility: Facility;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  showPark?: boolean;
}) {
  const park = PARKS.find((p) => p.id === facility.park);
  const { findRule } = useAlertRules();
  const rule = findRule({ park: facility.park, facility: facility.name });

  return (
    <li className="animate-fade-in flex items-center gap-1 rounded-2xl border border-ink-700/60 bg-ink-900 pr-1">
      <Link
        href={`/facility/${facility.park}/${encodeURIComponent(facility.name)}`}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-3 py-3 transition-colors hover:bg-ink-800"
      >
        <WaitBadge minutes={facility.standbyMinutes} status={facility.status} />

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{facility.name}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-500">
            {showPark && park ? <span style={{ color: park.accent }}>{park.shortName}</span> : null}
            {facility.area ? <span>{facility.area}</span> : null}
            {facility.premierAccess?.available ? (
              <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-violet-300">DPA販売中</span>
            ) : null}
            {facility.priorityPass?.available ? (
              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300">PP発行中</span>
            ) : null}
            {rule ? (
              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300">
                {rule.threshold}分で通知
              </span>
            ) : null}
            {facility.showTimes?.length ? (
              <span>{facility.showTimes.map((t) => t.time).join(" / ")}</span>
            ) : null}
          </div>
        </div>
      </Link>

      <AlertButton park={facility.park} facility={facility.name} />

      <FavoriteButton active={isFavorite} onToggle={onToggleFavorite} label={facility.name} />
    </li>
  );
}
