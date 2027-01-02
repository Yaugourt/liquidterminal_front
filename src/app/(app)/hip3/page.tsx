import type { Metadata } from "next";
import { Hip3OverviewPage } from "@/components/sections/hip3/overview/Hip3OverviewPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "hip3");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "HIP-3 overview",
  description: "How big HIP-3 is next to all Hyperliquid perps, how the volume moved by DEX, where the activity sits, and what the oracle gap, the deploy auction, the halted DEXs and the latest registrations say.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/**
 * The Overview tab of the HIP-3 section. A server component that reads `?view=` and `?show=` and hands them to the page,
 * so a link to the Report opens on the Report with no Screen paint first.
 */
export default async function Hip3OverviewRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <Hip3OverviewPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
