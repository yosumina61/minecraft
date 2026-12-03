import { NextResponse } from "next/server";
import { loadEvents } from "@/lib/data";

export async function GET() {
  return NextResponse.json(loadEvents());
}
