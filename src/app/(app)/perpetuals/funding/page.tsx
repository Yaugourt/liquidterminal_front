import type { Metadata } from "next";
import { PerpetualsFundingPage } from "@/components/sections/perpetuals/funding/PerpetualsFundingPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "perpetuals");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Perpetuals funding",
  description: "Funding on Hyperliquid, native and HIP-3: who pays whom, the highest and lowest rates per year, the dollars that move a day, the same asset on several DEXs, and the rates over 24 hours to 30 days.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/**
 * The Funding tab of the Perpetuals section. A server component that reads `?view=` and `?show=` and hands them to the
 * page, so a link to the Report opens on the Report with no Screen paint first.
 */
export default async function PerpetualsFundingRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <PerpetualsFundingPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
