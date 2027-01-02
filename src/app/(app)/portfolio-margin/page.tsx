import type { Metadata } from "next";
import { PmOverviewPage } from "@/components/sections/portfolio-margin/overview/PmOverviewPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "portfolio-margin");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Portfolio margin",
  description: "Hyperliquid portfolio margin: what is borrowed, lent and posted as collateral, every reserve with its rates, utilization and caps, and the accounts found with their debt and collateral.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The rebuilt Portfolio margin page, at `/portfolio-margin`. Reads `?view=` so a link to the Report opens on the Report, and `?show=` so a link to its charts or its tables opens on them. */
export default async function PortfolioMarginRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <PmOverviewPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
