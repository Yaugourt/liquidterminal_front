import type { Metadata } from "next";
import { PegPage } from "@/components/sections/stablecoins/peg/PegPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "stablecoins");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Stablecoin peg",
  description: "How close USDT0 and USDE trade to one dollar on Hyperliquid: order books, depth, the cost of an order and the closes of every hour.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Peg tab of the Stablecoins section; `?view=` opens on the Report, `?show=` on its charts or its tables. */
export default async function StablecoinsPegRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <PegPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
