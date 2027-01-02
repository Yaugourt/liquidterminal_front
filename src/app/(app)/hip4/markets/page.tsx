import type { Metadata } from "next";
import { Hip4MarketsPage } from "@/components/sections/hip4/markets/Hip4MarketsPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "hip4");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "HIP-4 open markets",
  description: "The open HIP-4 outcome markets: when each closes, its last trade price, the contracts traded in 24 hours and the collateral locked.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Markets tab of the HIP-4 section. A server component that reads `?view=` and `?show=` and hands them to the page. */
export default async function Hip4MarketsRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <Hip4MarketsPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
