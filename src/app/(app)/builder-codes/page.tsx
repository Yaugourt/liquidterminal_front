import type { Metadata } from "next";
import { BuilderCodesOverviewPage } from "@/components/sections/builder-codes/overview/BuilderCodesOverviewPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "builder-codes");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Builder codes overview",
  description: "Builder fees, volume and fills of the apps that route orders to Hyperliquid with a builder code, the largest builders of the last 24 hours, how concentrated they are and how fees split.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Overview tab of the Builder codes section, at `/builder-codes`. Reads `?view=` on the server so a link to the Report opens on it. */
export default async function BuilderCodesOverviewRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <BuilderCodesOverviewPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
