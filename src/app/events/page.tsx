import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import { loadEvents, loadGoods } from "@/lib/data";
import { formatShortDate, isOngoing, todayInTokyo } from "@/lib/format";
import { PARKS } from "@/lib/parks";

export const metadata = { title: "イベント | TDRナビ" };

export default function EventsPage() {
  const { events, meta } = loadEvents();
  const { goods } = loadGoods();
  const today = todayInTokyo();

  const ongoing = events.filter((e) => isOngoing(e.startDate, e.endDate, today));
  const upcoming = events.filter((e) => e.startDate > today);
  const past = events.filter((e) => e.endDate < today);

  const sections = [
    { title: "開催中", items: ongoing },
    { title: "開催予定", items: upcoming },
    { title: "終了したイベント", items: past },
  ].filter((s) => s.items.length > 0);

  return (
    <main>
      <PageHeader title="イベント" subtitle={`データ更新日: ${meta.curatedAt}`} />

      <div className="space-y-6 px-4">
        {sections.map((section) => (
          <section key={section.title}>
            <h2 className="mb-2 text-xs font-semibold tracking-wide text-ink-500">{section.title}</h2>
            <ul className="space-y-3">
              {section.items.map((event) => {
                const related = goods.filter((g) => g.eventId === event.id);
                return (
                  <li
                    key={event.id}
                    className="animate-fade-in rounded-2xl border border-ink-700/60 bg-ink-900 p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold">{event.title}</h3>
                      {isOngoing(event.startDate, event.endDate, today) ? (
                        <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300">
                          開催中
                        </span>
                      ) : null}
                    </div>

                    <p className="mt-1 text-[11px] text-ink-500">
                      {formatShortDate(event.startDate)} 〜{" "}
                      {event.endDate >= "2099-01-01" ? "当面のあいだ" : formatShortDate(event.endDate)}
                      {" ・ "}
                      {event.parks
                        .map((p) => PARKS.find((x) => x.id === p)?.shortName ?? p)
                        .join(" / ")}
                    </p>

                    <p className="mt-2 text-sm leading-relaxed text-ink-200">{event.summary}</p>

                    {event.highlights.length ? (
                      <ul className="mt-3 flex flex-wrap gap-1.5">
                        {event.highlights.map((h) => (
                          <li
                            key={h}
                            className="rounded-lg border border-ink-700/60 px-2 py-1 text-[11px] text-ink-200"
                          >
                            {h}
                          </li>
                        ))}
                      </ul>
                    ) : null}

                    {related.length ? (
                      <p className="mt-3 text-xs">
                        <Link href="/goods" className="text-sky-300 underline underline-offset-2">
                          関連グッズ {related.length}件を見る
                        </Link>
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
