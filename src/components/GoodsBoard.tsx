"use client";

import { useMemo, useState } from "react";
import Chips, { type Chip } from "./Chips";
import PageHeader from "./PageHeader";
import { GOODS_CATEGORY_LABEL, formatPrice, formatShortDate, todayInTokyo } from "@/lib/format";
import { PARKS } from "@/lib/parks";
import type { GoodsCategory, GoodsItem, ParkEvent } from "@/lib/types";

type CategoryFilter = GoodsCategory | "all";
type ParkFilter = "all" | "tdl" | "tds" | "resort";

const CATEGORY_CHIPS: Chip<CategoryFilter>[] = [
  { id: "all", label: "すべて" },
  ...(Object.keys(GOODS_CATEGORY_LABEL) as GoodsCategory[]).map((id) => ({
    id,
    label: GOODS_CATEGORY_LABEL[id],
  })),
];

const PARK_CHIPS: Chip<ParkFilter>[] = [
  { id: "all", label: "全エリア" },
  { id: "tdl", label: "ランド" },
  { id: "tds", label: "シー" },
  { id: "resort", label: "パーク外" },
];

const PARK_LABEL: Record<string, string> = {
  ...Object.fromEntries(PARKS.map((p) => [p.id, p.shortName])),
  resort: "パーク外",
};

export default function GoodsBoard({
  goods,
  events,
  curatedAt,
}: {
  goods: GoodsItem[];
  events: ParkEvent[];
  curatedAt: string;
}) {
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [park, setPark] = useState<ParkFilter>("all");
  const [query, setQuery] = useState("");
  const today = todayInTokyo();

  const eventTitle = useMemo(
    () => new Map(events.map((e) => [e.id, e.title])),
    [events],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return goods.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (park !== "all" && !item.parks.includes(park)) return false;
      if (needle) {
        const haystack = `${item.name} ${item.description} ${(item.tags ?? []).join(" ")}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [goods, category, park, query]);

  // 発売予定は「発売日が近い順」、発売中は「発売日が新しい順」
  const upcoming = filtered
    .filter((g) => g.releaseDate > today)
    .sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
  const released = filtered
    .filter((g) => g.releaseDate <= today)
    .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));

  return (
    <main>
      <PageHeader title="新グッズ" subtitle={`データ更新日: ${curatedAt}`} />

      <div className="space-y-3 px-4 pb-4">
        <label className="block">
          <span className="sr-only">グッズ名で検索</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="グッズ名・タグで検索"
            className="w-full rounded-xl border border-ink-700/60 bg-ink-900 px-3 py-2 text-sm outline-none placeholder:text-ink-500 focus:border-ink-500"
          />
        </label>
        <Chips chips={CATEGORY_CHIPS} value={category} onChange={setCategory} ariaLabel="カテゴリ" />
        <Chips chips={PARK_CHIPS} value={park} onChange={setPark} ariaLabel="販売エリア" />
      </div>

      {filtered.length === 0 ? (
        <p className="px-4 pt-8 text-center text-sm text-ink-500">
          条件に合うグッズがありません。
        </p>
      ) : (
        <div className="space-y-6 px-4">
          {[
            { title: "発売予定", items: upcoming },
            { title: "発売中", items: released },
          ]
            .filter((s) => s.items.length > 0)
            .map((section) => (
              <section key={section.title}>
                <h2 className="mb-2 text-xs font-semibold tracking-wide text-ink-500">
                  {section.title}
                </h2>
                <ul className="space-y-3">
                  {section.items.map((item) => (
                    <li
                      key={item.id}
                      className="animate-fade-in rounded-2xl border border-ink-700/60 bg-ink-900 p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-sm font-bold">{item.name}</h3>
                        <span className="shrink-0 text-sm font-semibold tabular-nums text-amber-300">
                          {formatPrice(item.price)}
                        </span>
                      </div>

                      <p className="mt-1 text-[11px] text-ink-500">
                        {formatShortDate(item.releaseDate)} 発売 ・{" "}
                        {GOODS_CATEGORY_LABEL[item.category]} ・{" "}
                        {item.parks.map((p) => PARK_LABEL[p] ?? p).join(" / ")}
                      </p>

                      <p className="mt-2 text-sm leading-relaxed text-ink-200">{item.description}</p>

                      {item.shops?.length ? (
                        <p className="mt-2 text-[11px] text-ink-500">
                          販売店舗: {item.shops.join("、")}
                        </p>
                      ) : null}

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {item.eventId && eventTitle.has(item.eventId) ? (
                          <span className="rounded-lg bg-pink-500/15 px-2 py-1 text-[11px] text-pink-300">
                            {eventTitle.get(item.eventId)}
                          </span>
                        ) : null}
                        {item.onlineAvailable ? (
                          <span className="rounded-lg bg-sky-500/15 px-2 py-1 text-[11px] text-sky-300">
                            オンライン販売あり
                          </span>
                        ) : null}
                        {(item.tags ?? []).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-lg border border-ink-700/60 px-2 py-1 text-[11px] text-ink-200"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
        </div>
      )}
    </main>
  );
}
