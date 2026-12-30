import type { Metadata } from "next";
import { HlpPage } from "@/components/sections/vaults/hlp/HlpPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "vaults");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "HLP vault",
  description: "What the HLP vault of Hyperliquid is worth, where its money sits, the positions it holds, its deposits and withdrawals, and its listed depositors.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** Reads `?view=` and `?show=` on the server: a link to the Report opens on the Report. */
export default async function HlpPageRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <HlpPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
