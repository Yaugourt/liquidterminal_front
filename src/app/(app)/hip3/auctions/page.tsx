import type { Metadata } from "next";
import { Hip3AuctionsPage } from "@/components/sections/hip3/auctions/Hip3AuctionsPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "hip3");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "HIP-3 Auctions",
  description: "The HIP-3 deploy auction: the price at the read and the time left, how the last auctions fell and where they were taken, which DEX the registered markets went to, and why attempts failed.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/**
 * The Auctions tab of the HIP-3 section. A server component that reads `?view=` and `?show=` and hands them to the page,
 * so a link to the Report opens on the Report with no Screen paint first.
 */
export default async function Hip3AuctionsRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <Hip3AuctionsPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
