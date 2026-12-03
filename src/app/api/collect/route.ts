import { NextResponse } from "next/server";
import { recordSnapshot } from "@/lib/history";
import { PARK_IDS } from "@/lib/parks";
import { getWaitTimes } from "@/lib/sources";

export const dynamic = "force-dynamic";

/**
 * 定期実行（cron）から叩いて履歴を貯めるためのエンドポイント。
 * TDR_COLLECT_TOKEN を設定した場合は Authorization: Bearer <token> が必要。
 */
export async function POST(request: Request) {
  const token = process.env.TDR_COLLECT_TOKEN;
  if (token && request.headers.get("authorization") !== `Bearer ${token}`) {
    return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
  }

  const results = await Promise.all(
    PARK_IDS.map(async (park) => {
      const snapshot = await getWaitTimes(park);
      return {
        park,
        source: snapshot.source,
        facilities: snapshot.facilities.length,
        recorded: recordSnapshot(snapshot),
      };
    }),
  );

  return NextResponse.json({ collectedAt: new Date().toISOString(), results });
}
