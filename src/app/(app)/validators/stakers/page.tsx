import type { Metadata } from "next";
import { StakersPage } from "@/components/sections/validators/stakers/StakersPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "validators");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "HYPE stakers",
  description: "What the largest HYPE stakers delegate and to which validators, the staking tiers, and how the stake is spread over every staker.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Stakers tab of the Validators section; `?view=` opens on the Report, `?show=` on its charts or its tables. */
export default async function ValidatorsStakersRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <StakersPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
