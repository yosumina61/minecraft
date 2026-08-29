import { NextResponse } from "next/server";
import { isParkId } from "@/lib/parks";
import { getWaitTimes } from "@/lib/sources";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const park = new URL(request.url).searchParams.get("park") ?? "tdl";
  if (!isParkId(park)) {
    return NextResponse.json({ error: "park は tdl か tds を指定してください" }, { status: 400 });
  }
  try {
    const snapshot = await getWaitTimes(park);
    return NextResponse.json(snapshot, {
      headers: { "cache-control": "public, max-age=0, s-maxage=60, stale-while-revalidate=120" },
    });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 502 });
  }
}
