"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * localStorage に保存する状態。
 *
 * - 同一タブの別コンポーネントにはカスタムイベントで、別タブには storage イベントで伝わる
 * - SSR とマークアップが食い違わないよう、初期値はマウント後に読み込む（ready で判別）
 * - プライベートブラウジング等で localStorage が使えなくても画面は動く
 */
export function usePersistentState<T>(
  key: string,
  fallback: T,
  revive: (raw: unknown) => T,
): {
  value: T;
  ready: boolean;
  update: (next: T | ((current: T) => T)) => void;
} {
  const changeEvent = `${key}:change`;

  const read = useCallback((): T => {
    if (typeof window === "undefined") return fallback;
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? fallback : revive(JSON.parse(raw));
    } catch {
      return fallback;
    }
  }, [key, fallback, revive]);

  const [value, setValue] = useState<T>(fallback);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setValue(read());
    setReady(true);
    const sync = () => setValue(read());
    window.addEventListener(changeEvent, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(changeEvent, sync);
      window.removeEventListener("storage", sync);
    };
  }, [read, changeEvent]);

  const update = useCallback(
    (next: T | ((current: T) => T)) => {
      // 保存済みの値を基準に更新する（別コンポーネントの変更を踏み潰さないため）
      const current = read();
      const resolved = typeof next === "function" ? (next as (c: T) => T)(current) : next;
      try {
        window.localStorage.setItem(key, JSON.stringify(resolved));
      } catch {
        // 保存できなくても画面上の状態は進める
      }
      setValue(resolved);
      window.dispatchEvent(new Event(changeEvent));
    },
    [key, read, changeEvent],
  );

  return { value, ready, update };
}
