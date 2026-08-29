import GoodsBoard from "@/components/GoodsBoard";
import { loadEvents, loadGoods } from "@/lib/data";

export const metadata = { title: "新グッズ | TDRナビ" };

export default function GoodsPage() {
  const { goods, meta } = loadGoods();
  const { events } = loadEvents();
  return <GoodsBoard goods={goods} events={events} curatedAt={meta.curatedAt} />;
}
