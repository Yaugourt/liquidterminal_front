import type { Metadata } from "next";
import { TradersActivityPage } from "@/components/sections/traders/activity/TradersActivityPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "traders");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Traders activity",
  description: "How many addresses traded on Hyperliquid in 24 hours, 7 days, 30 days and since the data source starts, the hourly 24 hour count with its weekday means, and the addresses with the most fills.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Activity tab of the Traders section, at `/traders/activity`. */
export default async function TradersActivityRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <TradersActivityPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
