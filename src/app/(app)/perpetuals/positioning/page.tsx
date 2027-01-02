import type { Metadata } from "next";
import { PerpetualsPositioningPage } from "@/components/sections/perpetuals/positioning/PerpetualsPositioningPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "perpetuals");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Perpetuals positioning",
  description: "How a cohort of the largest and best traders of Hyperliquid perpetuals is positioned: long and short, its bias over time, the coins it leans on, who they are, and the leaderboards of all traders.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/**
 * The Positioning tab of the Perpetuals section. A server component that reads `?view=` and `?show=` and hands
 * them to the page, so a link to the Report opens on the Report with no Screen paint first.
 */
export default async function PerpetualsPositioningRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <PerpetualsPositioningPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
