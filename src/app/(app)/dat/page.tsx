import type { Metadata } from "next";
import { DatPage } from "@/components/sections/dat/DatPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "dat");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "HYPE treasuries (DAT)",
  description: "The public companies that declare HYPE holdings: how much, as of which day, at which published cost, with the document and the sentence of each statement.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The DAT page; `?view=` opens on the Report, `?show=` on the charts or the tables alone. */
export default async function DatRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <DatPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
