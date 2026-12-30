import type { Metadata } from "next";
import { BuilderCodesTrendsPage } from "@/components/sections/builder-codes/trends/BuilderCodesTrendsPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";
import { BUILDER_CODES_TRENDS_DEFAULT_RANGE, BUILDER_CODES_TRENDS_RANGES, type BuilderCodesTrendsRange } from "@/services/builder-codes/types";

const SECTION = HL_SECTIONS.find((section) => section.id === "builder-codes");
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Builder codes, trends",
  description: "The daily history of builder fees on Hyperliquid: fees by builder, builder-user pairs, active builders, the share held by the largest builders and the last 13 weeks, with the days that were not read shown as gaps.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** The Trends tab, at `/builder-codes/trends`. Reads `?range=` on the server; an unknown value falls back to 90 days. */
export default async function BuilderCodesTrendsRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[]; range?: string | string[] }> }) {
  const { view, show, range } = await searchParams;
  const r = one(range);
  const initialRange: BuilderCodesTrendsRange = (BUILDER_CODES_TRENDS_RANGES as readonly string[]).includes(r ?? "") ? (r as BuilderCodesTrendsRange) : BUILDER_CODES_TRENDS_DEFAULT_RANGE;
  return <BuilderCodesTrendsPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} initialRange={initialRange} />;
}
