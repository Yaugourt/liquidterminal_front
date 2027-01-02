import type { Metadata } from "next";
import { SpotOrderFlowPage } from "@/components/sections/spot/order-flow/SpotOrderFlowPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "spot");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Spot order flow",
  description: "Hyperliquid spot order flow: the running TWAP orders and what is left to buy and to sell (estimate), how the orders of the day ended, the large trades and the latest trades.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Order flow tab of the Spot section, at `/spot/order-flow`. `?view=` and `?show=` are read on the server so the view asked for opens at once. */
export default async function SpotOrderFlowRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <SpotOrderFlowPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
