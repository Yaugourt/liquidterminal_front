import type { Metadata } from "next";
import { StablecoinPage } from "@/components/sections/stablecoins/stablecoin/StablecoinPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "stablecoins");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

// What the address asks for never enters the title: it may be anything.
export const metadata: Metadata = {
  title: "One stablecoin",
  description: "USDC, USDT0 or USDE on Hyperliquid: how much really exists, how close it trades to one dollar, what it is used for and who holds it.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

interface StablecoinRouteProps {
  searchParams: Promise<{ symbol?: string | string[]; view?: string | string[]; show?: string | string[] }>;
}

/** The page of the stablecoin given by `?symbol=` (any case; USDC without one); `?view=` opens on the Report, `?show=` on its charts or its tables. */
export default async function StablecoinRoute({ searchParams }: StablecoinRouteProps) {
  const { symbol, view, show } = await searchParams;
  const one = (Array.isArray(symbol) ? symbol[0] : symbol)?.trim().toUpperCase();
  return <StablecoinPage symbol={one || "USDC"} initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
