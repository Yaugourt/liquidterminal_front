import type { Metadata } from "next";
import { TradersLeaderboardPage } from "@/components/sections/traders/leaderboard/TradersLeaderboardPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "traders");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Traders leaderboard",
  description: "The accounts Hyperliquid lists ranked by result, losses, volume, account value or ROI over a day, a week, a month or all time, the data source's ranking of every address that traded, and how many of the largest gains hold across windows.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Leaderboard tab of the Traders section, at `/traders/leaderboard`. */
export default async function TradersLeaderboardRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <TradersLeaderboardPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
