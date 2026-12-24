import type { Metadata } from "next";
import { ProjectPageView } from "@/components/sections/projects/project/ProjectPageView";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "projects");
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Project",
  description: "One project of the Liquid Terminal directory of the Hyperliquid ecosystem: what the directory records, the figures a third-party index gives it on Hyperliquid, and other projects of its category.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

/** The page of one directory row, at `/projects/[slug]`. `directory` and `public-goods` are routes of their own. */
export default async function ProjectRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <ProjectPageView slug={slug.toLowerCase()} />;
}
