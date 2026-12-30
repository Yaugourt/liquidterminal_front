import type { Metadata } from "next";
import { SupplyPage } from "@/components/sections/stablecoins/supply/SupplyPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "stablecoins");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Stablecoin supply",
  description: "The real supply of each stablecoin on Hyperliquid, step by step, the USDC reserve, the spot balances by day, mints and burns, and the holders.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Supply tab of the Stablecoins section; `?view=` opens on the Report, `?show=` on its charts or its tables. */
export default async function StablecoinsSupplyRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <SupplyPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
