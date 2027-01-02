import type { Metadata } from "next";
import { Hip4OverviewPage } from "@/components/sections/hip4/overview/Hip4OverviewPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "hip4");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "HIP-4 overview",
  description: "How many HIP-4 outcome markets are open, the contracts traded and the collateral locked, the ten most traded markets, where the markets sit by category and by deployer, and which close next.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/**
 * The Overview tab of the HIP-4 section, at `/hip4`. A server component that reads `?view=` and `?show=` and hands them to the page, so a
 * link to the Report opens on the Report with no Screen paint first. The documentation is at `/hip4/docs`.
 */
export default async function Hip4OverviewRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <Hip4OverviewPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
