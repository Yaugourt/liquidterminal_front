import type { Metadata } from "next";
import { HypeOverviewPage } from "@/components/sections/hype/overview/HypeOverviewPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "hype");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "HYPE overview",
  description: "The price of HYPE, its supply by part, the income of the protocol by origin, what the Assistance Fund holds and buys, staking, holders and the reserve yield.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/**
 * The Overview tab of the HYPE section. It lives in the `(hype-v2)` group so the layout of the legacy pages (`app/(app)/hype`)
 * does not wrap it. Reads `?view=` and `?show=` on the server: a link to the Report, to the charts or to the tables opens on it.
 */
export default async function HypeOverviewRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <HypeOverviewPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
