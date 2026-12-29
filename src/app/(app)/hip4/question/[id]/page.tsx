import type { Metadata } from "next";
import { Hip4MarketPage } from "@/components/sections/hip4/market/Hip4MarketPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "hip4");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const number = /^\d{1,9}$/.test(id) ? ` question ${id}` : " market";
  return {
    title: `HIP-4${number}`,
    description: "One HIP-4 outcome market: its state, outcomes, live order book, trade price history, latest trades and rules.",
    robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
  };
}

/** The page of one HIP-4 question. A server component for the metadata, `?view=` and `?show=`; the page reads its number with `useParams`. */
export default async function Hip4QuestionRoute({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const { view, show } = await searchParams;
  return <Hip4MarketPage kind="question" initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
