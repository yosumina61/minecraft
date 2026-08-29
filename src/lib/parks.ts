import type { FacilityKind, ParkId } from "./types";

export const PARKS: { id: ParkId; name: string; shortName: string; accent: string }[] = [
  { id: "tdl", name: "東京ディズニーランド", shortName: "ランド", accent: "#ec4899" },
  { id: "tds", name: "東京ディズニーシー", shortName: "シー", accent: "#38bdf8" },
];

export const PARK_IDS: ParkId[] = ["tdl", "tds"];

export function isParkId(value: unknown): value is ParkId {
  return value === "tdl" || value === "tds";
}

export function parkName(park: ParkId): string {
  return PARKS.find((p) => p.id === park)?.name ?? park;
}

export const FACILITY_KINDS: { id: FacilityKind; label: string }[] = [
  { id: "attraction", label: "アトラクション" },
  { id: "greeting", label: "グリーティング" },
  { id: "show", label: "ショー" },
  { id: "restaurant", label: "レストラン" },
];

export function isFacilityKind(value: unknown): value is FacilityKind {
  return FACILITY_KINDS.some((k) => k.id === value);
}
