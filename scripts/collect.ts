/**
 * 待ち時間を1回取得して履歴に記録するCLI。
 * cron から定期実行して履歴を貯めるために使う。
 *
 *   npm run collect
 *   # 例: 営業時間中に5分ごと（crontab）
 *   #   0,5,10,15,20,25,30,35,40,45,50,55 9-22 * * * cd /path/to/app && npm run collect >> collect.log 2>&1
 */
import { recordSnapshot } from "@/lib/history";
import { PARK_IDS } from "@/lib/parks";
import { getWaitTimes } from "@/lib/sources";

async function main() {
  for (const park of PARK_IDS) {
    try {
      const snapshot = await getWaitTimes(park);
      const recorded = recordSnapshot(snapshot);
      console.log(
        `[${new Date().toISOString()}] ${park}: ${snapshot.facilities.length}件 source=${snapshot.source} ${
          recorded ? "記録しました" : "前回の記録から間隔が短いためスキップ"
        }`,
      );
      if (snapshot.notice) console.warn(`  ${snapshot.notice}`);
    } catch (error) {
      console.error(`[${park}] 取得に失敗しました: ${(error as Error).message}`);
      process.exitCode = 1;
    }
  }
}

await main();
