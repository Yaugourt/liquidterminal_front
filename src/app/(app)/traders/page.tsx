import type { Metadata } from "next";
import { TradersOverviewPage } from "@/components/sections/traders/overview/TradersOverviewPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "traders");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Traders overview",
  description: "How many addresses traded on Hyperliquid in 24 hours, 7 days and 30 days, the results and sizes of the accounts Hyperliquid lists, how concentrated the week is, the wallets liquidated and the largest open positions of the top traders.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Overview tab of the Traders section, at `/traders`. A server component that reads `?view=` and hands it to the page. */
export default async function TradersOverviewRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <TradersOverviewPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
