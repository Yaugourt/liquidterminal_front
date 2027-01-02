import type { Metadata } from "next";
import { SpotTokensPage } from "@/components/sections/spot/tokens/SpotTokensPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "spot");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Spot tokens",
  description: "Every Hyperliquid spot token: 24 hour volume, price, supply and what its market cap stands on, the bridged assets and their largest holders, and the deployers.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Tokens tab of the Spot section, at `/spot/tokens`. `?view=` and `?show=` are read on the server so the view asked for opens at once. */
export default async function SpotTokensRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <SpotTokensPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
