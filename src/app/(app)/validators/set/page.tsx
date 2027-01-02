import type { Metadata } from "next";
import { SetPage } from "@/components/sections/validators/set/SetPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "validators");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Validators",
  description: "Every validator of Hyperliquid: stake, share of the active stake, commission, reward rate, uptime and own stake, with search and filters.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Validators tab of the Validators section; `?view=` opens on the Report, `?show=` on its charts or its tables. */
export default async function ValidatorsSetRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <SetPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
