import type { Metadata } from "next";
import { TradersDistributionPage } from "@/components/sections/traders/distribution/TradersDistributionPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "traders");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Traders distribution",
  description: "How the accounts listed in Hyperliquid's ranking file split by size, how few of them hold the value, the volume, the gains and the losses, and how their results spread over a day, a week, a month and all time.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Distribution tab of the Traders section, at `/traders/distribution`. */
export default async function TradersDistributionRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <TradersDistributionPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
