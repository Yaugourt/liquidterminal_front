import type { Metadata } from "next";
import { UserVaultsPage } from "@/components/sections/vaults/user-vaults/UserVaultsPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "vaults");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "User vaults",
  description: "Every open user vault of Hyperliquid by value, gain, age and leader, with a search by name or address and the return and net flow of the largest ones.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** Reads `?view=` and `?show=` on the server: a link to the Report opens on the Report. */
export default async function UserVaultsPageRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <UserVaultsPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
