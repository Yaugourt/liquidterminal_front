import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BuilderCodesBuilderPage } from "@/components/sections/builder-codes/builder/BuilderCodesBuilderPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";
import { BUILDER_CODES_WINDOWS, type BuilderCodesWindow } from "@/services/builder-codes/types";

const SECTION = HL_SECTIONS.find((section) => section.id === "builder-codes");
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Builder codes, one builder",
  description: "One Hyperliquid builder over the last hour, 24 hours, 7 days or 30 days: builder fees, volume, users, its markets and its largest users.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** The page of one builder. An address that is not 40 hex digits is a 404; an unknown window falls back to 24 hours. */
export default async function BuilderCodesBuilderRoute({ params, searchParams }: { params: Promise<{ address: string }>; searchParams: Promise<{ view?: string | string[]; show?: string | string[]; window?: string | string[] }> }) {
  const { address } = await params;
  const { view, show, window } = await searchParams;
  if (!ADDRESS.test(address)) notFound();
  const w = one(window);
  const initialWindow: BuilderCodesWindow = (BUILDER_CODES_WINDOWS as readonly string[]).includes(w ?? "") ? (w as BuilderCodesWindow) : "24h";
  return <BuilderCodesBuilderPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} address={address.toLowerCase()} initialWindow={initialWindow} />;
}
