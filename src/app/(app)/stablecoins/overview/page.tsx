import type { Metadata } from "next";
import { OverviewPage } from "@/components/sections/stablecoins/overview/OverviewPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "stablecoins");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Stablecoins overview",
  description: "How many dollars sit on Hyperliquid, where the USDC reserve is held, the order books of USDT0 and USDE against USDC, and what each stablecoin is used for.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Overview tab of the Stablecoins section; `?view=` opens on the Report, `?show=` on its charts or its tables. */
export default async function StablecoinsOverviewRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <OverviewPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
