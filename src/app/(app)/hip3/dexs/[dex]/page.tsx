import type { Metadata } from "next";
import { dexFromSegment } from "@/components/sections/hip3/dex/model";
import { Hip3DexPage } from "@/components/sections/hip3/dex/Hip3DexPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "hip3");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

type Params = Promise<{ dex: string }>;

/** The title names the DEX as the visitor wrote it; the page itself shows the registry's spelling once it is read. */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const dex = dexFromSegment((await params).dex);
  return {
    title: `${dex} HIP-3 DEX`,
    description: `The ${dex} HIP-3 DEX on Hyperliquid: its volume and open interest, how full its caps are, its markets, the gap to its oracle, its top traders, its settings and roles, and every attempt to register a market on it.`,
    robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
  };
}

/**
 * The page of one HIP-3 DEX, under the DEXs tab of the HIP-3 section. The code is accepted in any case. A server
 * component that reads `?view=` and `?show=` and hands them to the page, so a link to the Report opens on the Report.
 */
export default async function Hip3DexRoute({ params, searchParams }: { params: Params; searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const [{ dex }, { view, show }] = await Promise.all([params, searchParams]);
  return <Hip3DexPage dex={dexFromSegment(dex)} initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
