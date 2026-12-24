import type { Metadata } from "next";
import { FlowsPage } from "@/components/sections/stablecoins/flows/FlowsPage";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "stablecoins");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Stablecoin flows",
  description: "The USDC credited to HyperCore over the last 24 full hours, hour by hour, and the largest credits.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Flows tab of the Stablecoins section; `?view=` opens on the Report. */
export default async function StablecoinsFlowsRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[] }> }) {
  const { view } = await searchParams;
  return <FlowsPage initialView={parseViewMode(view)} />;
}
