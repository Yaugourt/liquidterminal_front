import type { Metadata } from "next";
import { Hip4DeployersPage } from "@/components/sections/hip4/deployers/Hip4DeployersPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "hip4");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "HIP-4 deployers",
  description: "Who deploys HIP-4 outcome markets: the registry, the markets, contracts and collateral of each deployer, the addresses that may act for it and the fee scales its markets write.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Deployers tab of the HIP-4 section. A server component that reads `?view=` and `?show=` and hands them to the page. */
export default async function Hip4DeployersRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <Hip4DeployersPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
