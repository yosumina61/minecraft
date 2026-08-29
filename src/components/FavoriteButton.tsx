"use client";

export default function FavoriteButton({
  active,
  onToggle,
  label,
}: {
  active: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      aria-label={`${label}をお気に入り${active ? "から外す" : "に追加"}`}
      className={`shrink-0 rounded-full p-2 text-lg leading-none transition-colors ${
        active ? "text-amber-400" : "text-ink-500 hover:text-ink-200"
      }`}
    >
      {active ? "★" : "☆"}
    </button>
  );
}
