import type { Metadata } from "next";
import { PriorityFeesOverviewPage } from "@/components/sections/priority-fees/overview/PriorityFeesOverviewPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "priority-fees");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Priority fees overview",
  description: "The HYPE burned by Hyperliquid's order priority fees, who pays them and the fills that paid, and the gossip priority auctions apart.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Overview of the Priority fees section, at `/priority-fees`: reads `?view=` and `?show=`, so a link opens on the Report, or on the charts or the tables alone. */
export default async function PriorityFeesOverviewRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <PriorityFeesOverviewPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
