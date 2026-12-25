import type { Metadata } from "next";
import { PriorityFeesOverviewPage } from "@/components/sections/priority-fees/overview/PriorityFeesOverviewPage";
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

/** The Overview of the Priority fees section, at `/priority-fees`: reads `?view=` so a link to the Report opens on the Report. */
export default async function PriorityFeesOverviewRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[] }> }) {
  const { view } = await searchParams;
  return <PriorityFeesOverviewPage initialView={parseViewMode(view)} />;
}
