import { NextResponse } from "next/server";
import { getParkTrend, recordSnapshot } from "@/lib/history";
import { isParkId } from "@/lib/parks";
import { getWaitTimes } from "@/lib/sources";

export const dynamic = "force-dynamic";

/** 運営中アトラクションの平均待ち時間。1件もなければ null */
function averageWait(minutes: (number | null)[]): number | null {
  const values = minutes.filter((m): m is number => m !== null);
  if (values.length === 0) return null;
  return Math.round(values.reduce((sum, m) => sum + m, 0) / values.length);
}

export async function GET(request: Request) {
  const park = new URL(request.url).searchParams.get("park") ?? "tdl";
  if (!isParkId(park)) {
    return NextResponse.json({ error: "park は tdl か tds を指定してください" }, { status: 400 });
  }
  try {
    const snapshot = await getWaitTimes(park);

    // 履歴を貯める。書き込み間隔の制御は recordSnapshot 側で行う。
    // 履歴の失敗で待ち時間の配信まで落とさないよう、ここで握りつぶす。
    try {
      recordSnapshot(snapshot);
      const averageNow = averageWait(
        snapshot.facilities.filter((f) => f.kind === "attraction").map((f) => f.standbyMinutes),
      );
      snapshot.trend = getParkTrend(park, averageNow);
    } catch (error) {
      console.warn(`[history] 記録に失敗しました: ${(error as Error).message}`);
    }

    return NextResponse.json(snapshot, {
      headers: { "cache-control": "public, max-age=0, s-maxage=60, stale-while-revalidate=120" },
    });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 502 });
  }
}
