"use client";

import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "tdr-navi:favorites";
/** 同一タブ内の別コンポーネントにも変更を伝えるためのイベント名 */
const CHANGE_EVENT = "tdr-navi:favorites-change";

function read(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    // プライベートブラウジング等で localStorage が使えない場合
    return [];
  }
}

/** お気に入り施設名の管理。施設IDはデータ源によって変わり得るので「名前」をキーにする。 */
export function useFavorites() {
  const [favorites, setFavorites] = useState<string[]>([]);
  // SSR とマークアップを一致させるため、マウント後に読み込む
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setFavorites(read());
    setReady(true);
    const sync = () => setFavorites(read());
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const toggle = useCallback((name: string) => {
    const next = read().includes(name) ? read().filter((n) => n !== name) : [...read(), name];
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // 保存できなくても画面上の状態は更新する
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
    setFavorites(next);
  }, []);

  const isFavorite = useCallback((name: string) => favorites.includes(name), [favorites]);

  return { favorites, toggle, isFavorite, ready };
}
