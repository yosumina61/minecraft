"use client";

import { useEffect } from "react";

/** 通知表示用の Service Worker を登録する */
export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.warn("[sw] 登録に失敗しました", error);
    });
  }, []);

  return null;
}
