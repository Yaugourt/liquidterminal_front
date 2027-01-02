import type { Metadata } from "next";
import { ProjectsOverviewPage } from "@/components/sections/projects/overview/ProjectsOverviewPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "projects");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Projects overview",
  description: "The directory of projects that build on Hyperliquid, as Liquid Terminal lists them: how many rows, their categories, when they were added, and the figures a third-party index gives for the linked ones. A list, not a ranking.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Overview tab of the Projects section, at `/projects`. Reads `?view=` and `?show=` so a link opens on the mode and the panels it names. */
export default async function ProjectsOverviewRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <ProjectsOverviewPage initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
