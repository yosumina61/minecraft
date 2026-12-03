import type { Metadata, Viewport } from "next";
import AlertWatcher from "@/components/AlertWatcher";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import TabBar from "@/components/TabBar";
import "./globals.css";

export const metadata: Metadata = {
  title: "TDRナビ | 待ち時間・ショー・イベント・新グッズ",
  description:
    "東京ディズニーリゾートのアトラクション待ち時間、ショーやパレードのスケジュール、開催中イベント、新グッズ情報をまとめてチェックできるアプリ。",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  applicationName: "TDRナビ",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "TDRナビ" },
};

export const viewport: Viewport = {
  themeColor: "#0a0f1f",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <div className="mx-auto min-h-dvh w-full max-w-2xl">{children}</div>
        <TabBar />
        <AlertWatcher />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
