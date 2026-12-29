import type { Metadata } from "next";
import { PerpetualsOverviewPage } from "@/components/sections/perpetuals/overview/PerpetualsOverviewPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "perpetuals");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Perpetuals overview",
  description: "Every perpetual market on Hyperliquid, native and HIP-3: volume, open interest, price moves, funding, liquidations and TWAP flow, read live.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/**
 * The Overview tab of the Perpetuals section. A server component that reads `?view=` and `?show=` and hands them to the
 * page, so a link to the Report opens on the Report with no Screen paint first.
 */
export default async function PerpetualsPage({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <PerpetualsOverviewPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
