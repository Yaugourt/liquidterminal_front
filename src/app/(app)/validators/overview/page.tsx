import type { Metadata } from "next";
import { OverviewPage } from "@/components/sections/validators/overview/OverviewPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "validators");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Validators overview",
  description: "How much HYPE is staked on Hyperliquid, what staking pays net of commission, who holds the stake and which validators are outside the active group.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Overview tab of the Validators section; `?view=` opens on the Report, `?show=` on its charts or its tables. */
export default async function ValidatorsOverviewRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <OverviewPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
