"use client";

import { useState } from "react";
import AlertSheet from "./AlertSheet";
import { useAlertRules } from "@/hooks/useAlertRules";
import type { ParkId } from "@/lib/types";

function BellIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden fill="none">
      <path
        d="M12 3.5a5.5 5.5 0 0 0-5.5 5.5v3.2l-1.3 2.6a.6.6 0 0 0 .54.87h12.52a.6.6 0 0 0 .54-.87l-1.3-2.6V9A5.5 5.5 0 0 0 12 3.5Z"
        fill={active ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M9.8 19a2.3 2.3 0 0 0 4.4 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/** 通知しきい値の設定ボタン。押すと設定シートが開く。 */
export default function AlertButton({ park, facility }: { park: ParkId; facility: string }) {
  const { findRule } = useAlertRules();
  const [open, setOpen] = useState(false);
  const rule = findRule({ park, facility });

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-pressed={Boolean(rule)}
        aria-label={
          rule
            ? `${facility}の通知設定（${rule.threshold}分以下で通知中）`
            : `${facility}の通知を設定`
        }
        className={`shrink-0 rounded-full p-2 transition-colors ${
          rule ? "text-emerald-400" : "text-ink-500 hover:text-ink-200"
        }`}
      >
        <BellIcon active={Boolean(rule)} />
      </button>

      {open ? <AlertSheet park={park} facility={facility} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
