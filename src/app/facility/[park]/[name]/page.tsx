import { notFound } from "next/navigation";
import FacilityDetail from "@/components/FacilityDetail";
import { isParkId } from "@/lib/parks";

export default async function FacilityPage({
  params,
}: {
  params: Promise<{ park: string; name: string }>;
}) {
  const { park, name } = await params;
  if (!isParkId(park)) notFound();
  return <FacilityDetail park={park} facility={decodeURIComponent(name)} />;
}
