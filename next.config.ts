import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    // 公式サイトの商品画像などを表示する場合のホワイトリスト
    remotePatterns: [
      { protocol: "https", hostname: "media1.tokyodisneyresort.jp" },
      { protocol: "https", hostname: "www.tokyodisneyresort.jp" },
    ],
  },
};

export default nextConfig;
