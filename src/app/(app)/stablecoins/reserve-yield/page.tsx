import type { Metadata } from "next";
import { ReserveYieldPage } from "@/components/sections/stablecoins/reserve-yield/ReserveYieldPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "stablecoins");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "USDC reserve yield",
  description: "What the USDC reserve has paid to Hyperliquid, payment by payment, when the next one is expected, and the ledger of the interest account.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Reserve yield tab of the Stablecoins section; `?view=` opens on the Report, `?show=` on its charts or its tables. */
export default async function StablecoinsReserveYieldRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <ReserveYieldPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
