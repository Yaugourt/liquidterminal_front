import type { Metadata } from "next";
import { SpotLaunchesPage } from "@/components/sections/spot/launches/SpotLaunchesPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "spot");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Spot launches",
  description: "The Hyperliquid spot deploy auction: the price of the slot as read, the past slots and every sale, what became of the tokens, and the refused purchases.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Launches tab of the Spot section, at `/spot/launches`. `?view=` and `?show=` are read on the server so the view asked for opens at once. */
export default async function SpotLaunchesRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <SpotLaunchesPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
