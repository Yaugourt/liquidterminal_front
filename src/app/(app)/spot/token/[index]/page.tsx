import type { Metadata } from "next";
import { SpotTokenPage } from "@/components/sections/spot/token/SpotTokenPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "spot");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

interface SpotTokenRouteProps {
  params: Promise<{ index: string }>;
  searchParams: Promise<{ view?: string | string[]; show?: string | string[] }>;
}

/** The title names the token by its number only: a name is not a key, and the server reads nothing to build it. */
export async function generateMetadata({ params }: { params: Promise<{ index: string }> }): Promise<Metadata> {
  const { index } = await params;
  const number = /^\d{1,6}$/.test(index) ? ` #${Number(index)}` : "";
  return {
    title: `Spot token${number}`,
    description: "One Hyperliquid spot token: price and candles, pairs, order book and latest trades, supply, holders, its perpetual and where it came from.",
    robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
  };
}

/** The page of one Spot token, at `/spot/token/:index`. `?view=` and `?show=` are read on the server so the view asked for opens at once. */
export default async function SpotTokenRoute({ searchParams }: SpotTokenRouteProps) {
  const { view, show } = await searchParams;
  return <SpotTokenPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
