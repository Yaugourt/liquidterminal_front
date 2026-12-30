import type { Metadata } from "next";
import { Hip3DexsPage } from "@/components/sections/hip3/dexs/Hip3DexsPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "hip3");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "HIP-3 DEXs",
  description: "Who runs each HIP-3 DEX and with what settings: which are active, how full each open interest cap is, where growth mode applies, how much HYPE stands behind each deployer, and which addresses serve more than one DEX.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/**
 * The DEXs tab of the HIP-3 section. A server component that reads `?view=` and `?show=` and hands them to the page, so a
 * link to the Report opens on the Report with no Screen paint first.
 */
export default async function Hip3DexsRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <Hip3DexsPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
