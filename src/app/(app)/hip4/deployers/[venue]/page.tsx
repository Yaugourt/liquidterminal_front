import type { Metadata } from "next";
import { Hip4DeployerPage } from "@/components/sections/hip4/deployer/Hip4DeployerPage";
import { isDeployerName, nameFromSegment } from "@/components/sections/hip4/deployer/model";
import { deployerLabel } from "@/components/sections/hip4/shared/DeployerName";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "hip4");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

type Params = Promise<{ venue: string }>;

/** The title names the deployer as the visitor wrote it; an address that cannot be a name is not written back. */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const venue = nameFromSegment((await params).venue);
  return {
    title: isDeployerName(venue) ? `${deployerLabel(venue)} HIP-4 deployer` : "HIP-4 deployer",
    description: "One deployer of HIP-4 outcome markets: its open markets, what they trade and lock, the addresses that may act for it and the fee scale its markets write.",
    robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
  };
}

/**
 * The page of one HIP-4 deployer, under the Deployers tab. The name is accepted in any case. A server component that
 * reads `?view=` and `?show=` and hands them to the page, so a link to the Report opens on the Report.
 */
export default async function Hip4DeployerRoute({ params, searchParams }: { params: Params; searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const [{ venue }, { view, show }] = await Promise.all([params, searchParams]);
  return <Hip4DeployerPage venue={nameFromSegment(venue)} initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
