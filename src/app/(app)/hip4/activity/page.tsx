import type { Metadata } from "next";
import { Hip4ActivityPage } from "@/components/sections/hip4/activity/Hip4ActivityPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "hip4");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "HIP-4 activity",
  description: "How much is traded on HIP-4 outcome markets: fills, buy notional, fees and users per day, where the contracts are, when in the day, how big a fill is and the latest fills.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Activity tab of the HIP-4 section. A server component that reads `?view=` and `?show=` and hands them to the page. */
export default async function Hip4ActivityRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <Hip4ActivityPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
