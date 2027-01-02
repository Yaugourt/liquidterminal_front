import type { Metadata } from "next";
import { Hip4SettledPage } from "@/components/sections/hip4/settled/Hip4SettledPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "hip4");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "HIP-4 settled markets",
  description: "What HIP-4 outcome markets settled to, when, how long after closing and at which price, with the markets still awaiting a result.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Settled tab of the HIP-4 section. A server component that reads `?view=` and `?show=` and hands them to the page. */
export default async function Hip4SettledRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <Hip4SettledPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
