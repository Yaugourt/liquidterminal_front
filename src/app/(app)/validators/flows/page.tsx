import type { Metadata } from "next";
import { FlowsPage } from "@/components/sections/validators/flows/FlowsPage";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "validators");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Staking flows",
  description: "HYPE delegated, undelegated and moved between validators, the stake change of each validator, and what is waiting to leave staking.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Flows tab of the Validators section; `?view=` opens on the Report. */
export default async function ValidatorsFlowsRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[] }> }) {
  const { view } = await searchParams;
  return <FlowsPage initialView={parseViewMode(view)} />;
}
