/**
 * データ源の切り替え。
 *
 * TDR_DATA_SOURCE:
 *   - "live" : 公式リアルタイムJSONのみ（失敗したらエラー）
 *   - "mock" : サンプルデータのみ
 *   - "auto" : liveを試し、失敗したらmockへフォールバック（既定）
 */
import { FACILITY_KINDS } from "../parks";
import type { DataSourceKind, Facility, ParkId, WaitTimeSnapshot } from "../types";
import { buildMockFacilities } from "./mock";
import { DEFAULT_REALTIME_BASE, fetchFacilities } from "./tdr-realtime";

export type SourceMode = "live" | "mock" | "auto";

export function resolveSourceMode(env: NodeJS.ProcessEnv = process.env): SourceMode {
  const raw = (env.TDR_DATA_SOURCE ?? "auto").toLowerCase();
  return raw === "live" || raw === "mock" ? raw : "auto";
}

function cacheTtlSeconds(env: NodeJS.ProcessEnv = process.env): number {
  const parsed = Number(env.TDR_CACHE_TTL_SECONDS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 60;
}

async function fetchLive(park: ParkId): Promise<Facility[]> {
  const options = {
    base: process.env.TDR_REALTIME_BASE || DEFAULT_REALTIME_BASE,
    userAgent: process.env.TDR_USER_AGENT || undefined,
    revalidateSeconds: cacheTtlSeconds(),
  };
  const results = await Promise.allSettled(
    FACILITY_KINDS.map((kind) => fetchFacilities(park, kind.id, options)),
  );
  const facilities = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  // 全種別が失敗した場合は live 取得失敗とみなす
  if (facilities.length === 0) {
    const firstError = results.find((r) => r.status === "rejected");
    throw new Error(
      firstError && firstError.status === "rejected"
        ? String((firstError.reason as Error)?.message ?? firstError.reason)
        : "リアルタイムJSONから施設を取得できませんでした",
    );
  }
  return facilities;
}

/** 1パークぶんの待ち時間スナップショットを取得する */
export async function getWaitTimes(park: ParkId, mode = resolveSourceMode()): Promise<WaitTimeSnapshot> {
  const fetchedAt = new Date().toISOString();

  if (mode === "mock") {
    return { park, fetchedAt, source: "mock", facilities: buildMockFacilities(park) };
  }

  try {
    const facilities = await fetchLive(park);
    return { park, fetchedAt, source: "live" as DataSourceKind, facilities };
  } catch (error) {
    if (mode === "live") throw error;
    return {
      park,
      fetchedAt,
      source: "mock",
      facilities: buildMockFacilities(park),
      notice: `公式データを取得できなかったためサンプルデータを表示しています (${
        (error as Error).message
      })`,
    };
  }
}
