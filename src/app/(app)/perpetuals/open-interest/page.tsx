import type { Metadata } from "next";
import { PerpetualsOpenInterestPage } from "@/components/sections/perpetuals/open-interest/PerpetualsOpenInterestPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "perpetuals");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Perpetuals open interest",
  description: "Open interest on Hyperliquid, native and HIP-3: how much there is, how it is spread over the markets, which DEXs and categories hold it, how close markets are to their caps, and its history.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/**
 * The Open interest tab of the Perpetuals section. A server component that reads `?view=` and `?show=` and hands
 * them to the page, so a link to the Report opens on the Report with no Screen paint first.
 */
export default async function PerpetualsOpenInterestRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <PerpetualsOpenInterestPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
