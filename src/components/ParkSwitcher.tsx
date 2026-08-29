"use client";

import { PARKS } from "@/lib/parks";
import type { ParkId } from "@/lib/types";

export default function ParkSwitcher({
  value,
  onChange,
}: {
  value: ParkId;
  onChange: (park: ParkId) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="パークの切り替え"
      className="flex gap-1 rounded-full border border-ink-700/60 bg-ink-900 p-1"
    >
      {PARKS.map((park) => {
        const active = park.id === value;
        return (
          <button
            key={park.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(park.id)}
            className={`flex-1 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
              active ? "text-ink-950" : "text-ink-200 hover:bg-ink-800"
            }`}
            style={active ? { backgroundColor: park.accent } : undefined}
          >
            {park.shortName}
          </button>
        );
      })}
    </div>
  );
}
