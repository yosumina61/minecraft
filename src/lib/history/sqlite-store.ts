import { DatabaseSync } from "node:sqlite";
import type { ParkId } from "../types";
import { tokyoTime } from "./analyze";
import type { DailyAverage, HistoryStore } from "./store";
import type { DayType, WaitSample } from "./types";

/**
 * Node 標準の node:sqlite を使った履歴ストア。ネイティブ依存を追加せずに済む。
 *
 * 日付・スロット・曜日区分は書き込み時に列として持たせている。
 * 読み出しのたびにタイムゾーン計算をやり直さずに済み、
 * 「平日の14:00の平均」のような集計をSQL側で完結できる。
 */
export class SqliteHistoryStore implements HistoryStore {
  readonly kind = "sqlite" as const;
  private db: DatabaseSync;

  constructor(filename: string) {
    this.db = new DatabaseSync(filename);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS samples (
        park     TEXT    NOT NULL,
        facility TEXT    NOT NULL,
        kind     TEXT    NOT NULL,
        ts       INTEGER NOT NULL,
        date     TEXT    NOT NULL,
        slot     INTEGER NOT NULL,
        day_type TEXT    NOT NULL,
        minutes  INTEGER,
        status   TEXT    NOT NULL,
        PRIMARY KEY (park, facility, ts)
      );
      CREATE INDEX IF NOT EXISTS idx_samples_facility ON samples (park, facility, ts);
      CREATE INDEX IF NOT EXISTS idx_samples_slot ON samples (park, day_type, slot);
      CREATE INDEX IF NOT EXISTS idx_samples_ts ON samples (ts);
    `);
  }

  record(samples: WaitSample[]): void {
    const insert = this.db.prepare(`
      INSERT INTO samples (park, facility, kind, ts, date, slot, day_type, minutes, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (park, facility, ts) DO UPDATE SET minutes = excluded.minutes, status = excluded.status
    `);
    this.db.exec("BEGIN");
    try {
      for (const sample of samples) {
        const t = tokyoTime(sample.ts);
        insert.run(
          sample.park,
          sample.facility,
          sample.kind,
          sample.ts,
          t.date,
          t.slot,
          t.dayType,
          sample.minutes,
          sample.status,
        );
      }
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  listSamples(park: ParkId, facility: string, sinceTs: number): WaitSample[] {
    const rows = this.db
      .prepare(
        `SELECT park, facility, kind, ts, minutes, status FROM samples
         WHERE park = ? AND facility = ? AND ts >= ? ORDER BY ts`,
      )
      .all(park, facility, sinceTs) as unknown as WaitSample[];
    return rows.map((row) => ({ ...row, minutes: row.minutes ?? null }));
  }

  dailyAveragesAt(park: ParkId, dayType: DayType, slot: number): DailyAverage[] {
    return this.db
      .prepare(
        `SELECT date, AVG(minutes) AS average FROM samples
         WHERE park = ? AND day_type = ? AND slot = ? AND kind = 'attraction' AND minutes IS NOT NULL
         GROUP BY date ORDER BY date`,
      )
      .all(park, dayType, slot) as unknown as DailyAverage[];
  }

  lastRecordedAt(park: ParkId): number | null {
    const row = this.db
      .prepare("SELECT MAX(ts) AS ts FROM samples WHERE park = ?")
      .get(park) as { ts: number | null } | undefined;
    return row?.ts ?? null;
  }

  prune(beforeTs: number): void {
    this.db.prepare("DELETE FROM samples WHERE ts < ?").run(beforeTs);
  }

  count(): number {
    const row = this.db.prepare("SELECT COUNT(*) AS n FROM samples").get() as { n: number };
    return row.n;
  }
}
