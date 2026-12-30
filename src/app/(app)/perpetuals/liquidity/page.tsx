import type { Metadata } from "next";
import { PerpetualsLiquidityPage } from "@/components/sections/perpetuals/liquidity/PerpetualsLiquidityPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "perpetuals");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Perpetuals liquidity",
  description: "How deep and how cheap the Hyperliquid perpetual markets are to trade: the spread, the depth within 10, 50 and 100 basis points, the cost of a $10K, $100K or $1M market order, and each market's hourly history.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/**
 * The Liquidity tab of the Perpetuals section. A server component that reads `?view=`, `?show=` and `?market=` and hands
 * them to the page, so a link to the Report opens on the Report with no Screen paint first, and a link to a market opens its history.
 */
export default async function PerpetualsLiquidityRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[]; market?: string | string[] }> }) {
  const { view, show, market } = await searchParams;
  return <PerpetualsLiquidityPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} initialMarket={typeof market === "string" && market.trim() !== "" ? market : null} />;
}
