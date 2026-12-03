/**
 * ブラウザ通知のラッパー。
 *
 * Android Chrome など一部の環境では `new Notification()` が使えず、
 * Service Worker の registration.showNotification() 経由でしか通知を出せない。
 * そのため registration があればそちらを優先する。
 */

export function notificationsSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export function notificationPermission(): NotificationPermission | "unsupported" {
  return notificationsSupported() ? Notification.permission : "unsupported";
}

/** 通知の許可を求める。すでに決まっていればその結果をそのまま返す。 */
export async function requestNotificationPermission(): Promise<NotificationPermission | "unsupported"> {
  if (!notificationsSupported()) return "unsupported";
  if (Notification.permission !== "default") return Notification.permission;
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export interface NotifyOptions {
  title: string;
  body: string;
  /** 同じ tag の通知は上書きされる（同じ施設で通知が積み上がらないように） */
  tag: string;
  /** 通知をタップしたときに開くパス */
  url?: string;
}

/** @returns 通知を出せたかどうか */
export async function notify({ title, body, tag, url }: NotifyOptions): Promise<boolean> {
  if (!notificationsSupported() || Notification.permission !== "granted") return false;

  const options: NotificationOptions & { data?: unknown } = {
    body,
    tag,
    icon: "/icon.svg",
    badge: "/icon.svg",
    data: { url: url ?? "/" },
  };

  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) {
      await registration.showNotification(title, options);
      return true;
    }
  } catch {
    // Service Worker が使えない場合は下の直接生成にフォールバックする
  }

  try {
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}
