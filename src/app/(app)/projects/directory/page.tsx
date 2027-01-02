import type { Metadata } from "next";
import { DirectoryPage } from "@/components/sections/projects/directory/DirectoryPage";
import { parseDirectoryQuery } from "@/components/sections/projects/directory/query";
import { parsePanelView } from "@/components/socle/panel-view";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "projects");
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Projects directory",
  description: "Every project of the Liquid Terminal directory of the Hyperliquid ecosystem: search, one category at a time, links, the day each row was imported, and the figures a third-party index gives the linked ones. A list, not a ranking.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The Directory tab of the Projects section, at `/projects/directory`. The address carries the query and the choice of panels (`?show=`). */
export default async function ProjectsDirectoryRoute({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  return <DirectoryPage initialQuery={parseDirectoryQuery(params)} initialShow={parsePanelView(params.show)} />;
}
