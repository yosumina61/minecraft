import { NextResponse } from "next/server";
import { getFacilityHistory, getHistoryStore } from "@/lib/history";
import { isParkId } from "@/lib/parks";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const park = params.get("park") ?? "";
  const facility = params.get("facility") ?? "";

  if (!isParkId(park)) {
    return NextResponse.json({ error: "park は tdl か tds を指定してください" }, { status: 400 });
  }
  if (!facility) {
    return NextResponse.json({ error: "facility を指定してください" }, { status: 400 });
  }

  const history = getFacilityHistory(park, facility);
  return NextResponse.json({ ...history, store: getHistoryStore().kind });
}
