import type { Metadata } from "next";
import { TradersExposurePage } from "@/components/sections/traders/exposure/TradersExposurePage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "traders");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Traders exposure",
  description: "What a group of top traders holds on Hyperliquid's native perpetual markets: open positions by leverage, margin type and distance to liquidation, exposure by market, and the wallets liquidated in 24 hours. Top traders, not the market.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Exposure tab of the Traders section, at `/traders/exposure`. */
export default async function TradersExposureRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <TradersExposurePage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
