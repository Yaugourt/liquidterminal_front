import type { Metadata } from "next";
import { BuilderCodesBuildersPage } from "@/components/sections/builder-codes/builders/BuilderCodesBuildersPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";
import { BUILDER_CODES_SORTS, BUILDER_CODES_WINDOWS, type BuilderCodesSort, type BuilderCodesWindow } from "@/services/builder-codes/types";

const SECTION = HL_SECTIONS.find((section) => section.id === "builder-codes");
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Builder codes, builders",
  description: "The 100 largest Hyperliquid builders of the last hour, 24 hours, 7 days or 30 days, ranked by builder fees, volume, users or fills, with where each name comes from.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** The Builders tab, at `/builder-codes/builders`. Reads `?window=` and `?sort=` on the server; an unknown value falls back to 24 hours by builder fees. */
export default async function BuilderCodesBuildersRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[]; window?: string | string[]; sort?: string | string[] }> }) {
  const { view, show, window, sort } = await searchParams;
  const w = one(window);
  const s = one(sort);
  const initialWindow: BuilderCodesWindow = (BUILDER_CODES_WINDOWS as readonly string[]).includes(w ?? "") ? (w as BuilderCodesWindow) : "24h";
  const initialSort: BuilderCodesSort = (BUILDER_CODES_SORTS as readonly string[]).includes(s ?? "") ? (s as BuilderCodesSort) : "builderFees";
  return <BuilderCodesBuildersPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} initialWindow={initialWindow} initialSort={initialSort} />;
}
