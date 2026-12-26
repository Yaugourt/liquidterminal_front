import type { Metadata } from "next";
import { SpotMarketsPage } from "@/components/sections/spot/markets/SpotMarketsPage";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "spot");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Spot markets",
  description: "Every Hyperliquid spot pair: 24 hour volume, price and change, the volume by day and by pair, and the spread, depth and order cost of the largest pairs.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Markets tab of the Spot section, at `/spot/markets`. `?view=` is read on the server so the Report opens at once. */
export default async function SpotMarketsRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[] }> }) {
  const { view } = await searchParams;
  return <SpotMarketsPage initialView={parseViewMode(view)} />;
}
