import type { Metadata } from "next";
import { PerpetualsOrderFlowPage } from "@/components/sections/perpetuals/order-flow/PerpetualsOrderFlowPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "perpetuals");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Perpetuals order flow",
  description: "The TWAP orders still to execute on Hyperliquid perpetuals, the large trades just printed and who took them, the trades traders closed, and the realized result by day.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/**
 * The Order flow tab of the Perpetuals section. A server component that reads `?view=` and `?show=` and hands them to the page, so a
 * link to the Report opens on the Report with no Screen paint first.
 */
export default async function PerpetualsOrderFlowRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <PerpetualsOrderFlowPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
