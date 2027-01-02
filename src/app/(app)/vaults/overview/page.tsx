import type { Metadata } from "next";
import { VaultsOverviewPage } from "@/components/sections/vaults/overview/VaultsOverviewPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "vaults");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Vaults overview",
  description: "How much money sits in Hyperliquid vaults: HLP and the user vaults, their size, net flow, gain and return by window, and the largest user vaults.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** Reads `?view=` and `?show=` on the server: a link to the Report opens on the Report. */
export default async function VaultsOverviewPageRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <VaultsOverviewPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
