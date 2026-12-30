import type { Metadata } from "next";
import { PerpetualsLiquidationsPage } from "@/components/sections/perpetuals/liquidations/PerpetualsLiquidationsPage";
import { parsePeriod, parseScope } from "@/components/sections/perpetuals/liquidations/model";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "perpetuals");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Perpetuals liquidations",
  description: "Liquidations on Hyperliquid, native and HIP-3: how much was forced out, when, on which markets, at what size, and the largest events, over 1 hour to 30 days.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

type Query = { view?: string | string[]; show?: string | string[]; period?: string | string[]; scope?: string | string[] };

/**
 * The Liquidations tab of the Perpetuals section. A server component that reads `?view=`, `?show=`, `?period=`
 * and `?scope=` and hands them to the page, so a link to the Report, or to 7 days of HIP-3 liquidations, opens on
 * it with no other view painted first.
 */
export default async function PerpetualsLiquidationsRoute({ searchParams }: { searchParams: Promise<Query> }) {
  const { view, show, period, scope } = await searchParams;
  return <PerpetualsLiquidationsPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} initialParams={{ period: parsePeriod(period), scope: parseScope(scope) }} />;
}
