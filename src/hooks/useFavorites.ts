"use client";

import { useCallback } from "react";
import { usePersistentState } from "./usePersistentState";

const STORAGE_KEY = "tdr-navi:favorites";
const EMPTY: string[] = [];

function reviveNames(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === "string") : [];
}

/** お気に入り施設の管理。施設IDはデータ源によって変わり得るので「名前」をキーにする。 */
export function useFavorites() {
  const { value: favorites, ready, update } = usePersistentState(STORAGE_KEY, EMPTY, reviveNames);

  const toggle = useCallback(
    (name: string) =>
      update((current) =>
        current.includes(name) ? current.filter((n) => n !== name) : [...current, name],
      ),
    [update],
  );

  const isFavorite = useCallback((name: string) => favorites.includes(name), [favorites]);

  return { favorites, toggle, isFavorite, ready };
}
