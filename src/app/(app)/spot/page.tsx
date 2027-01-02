import type { Metadata } from "next";
import { SpotOverviewPage } from "@/components/sections/spot/overview/SpotOverviewPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "spot");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Spot overview",
  description: "The Hyperliquid spot market: 24 hour volume and fees, the volume by day, the largest movers, the volume by token and by quote asset, the latest token deploys and the deploy auction.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/**
 * The Overview tab of the Spot section, at `/spot`. A server component that reads `?view=` and `?show=` and hands them to
 * the page, so a link to the Report opens on the Report with no Screen paint first. The pages under `/market/spot` stay as they are.
 */
export default async function SpotOverviewRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <SpotOverviewPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
