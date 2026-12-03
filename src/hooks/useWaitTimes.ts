"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ParkId, WaitTimeSnapshot } from "@/lib/types";

const AUTO_REFRESH_MS = 60_000;

interface State {
  snapshot: WaitTimeSnapshot | null;
  loading: boolean;
  error: string | null;
}

/** 指定パークの待ち時間を取得し、60秒ごとに自動更新する */
export function useWaitTimes(park: ParkId) {
  const [state, setState] = useState<State>({ snapshot: null, loading: true, error: null });
  // 表示中のパークと非同期レスポンスがずれた場合に古い結果を捨てるための番兵
  const requestId = useRef(0);

  const load = useCallback(
    async (targetPark: ParkId, { silent = false } = {}) => {
      const id = ++requestId.current;
      if (!silent) setState((s) => ({ ...s, loading: true, error: null }));
      try {
        const res = await fetch(`/api/wait-times?park=${targetPark}`, { cache: "no-store" });
        if (!res.ok) throw new Error(`取得に失敗しました (${res.status})`);
        const snapshot = (await res.json()) as WaitTimeSnapshot;
        if (id !== requestId.current) return;
        setState({ snapshot, loading: false, error: null });
      } catch (error) {
        if (id !== requestId.current) return;
        setState((s) => ({ ...s, loading: false, error: (error as Error).message }));
      }
    },
    [],
  );

  useEffect(() => {
    void load(park);
    const timer = setInterval(() => void load(park, { silent: true }), AUTO_REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void load(park, { silent: true });
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [park, load]);

  const refresh = useCallback(() => load(park), [load, park]);

  return { ...state, refresh };
}
