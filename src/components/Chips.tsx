"use client";

export interface Chip<T extends string> {
  id: T;
  label: string;
}

export default function Chips<T extends string>({
  chips,
  value,
  onChange,
  ariaLabel,
}: {
  chips: Chip<T>[];
  value: T;
  onChange: (id: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4"
    >
      {chips.map((chip) => {
        const active = chip.id === value;
        return (
          <button
            key={chip.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(chip.id)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
              active
                ? "border-white/80 bg-white text-ink-950"
                : "border-ink-700/60 bg-ink-900 text-ink-200 hover:bg-ink-800"
            }`}
          >
            {chip.label}
          </button>
        );
      })}
    </div>
  );
}
