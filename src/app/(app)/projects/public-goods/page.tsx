import type { Metadata } from "next";
import { PublicGoodsPage, type PublicGoodsTab } from "@/components/sections/projects/public-goods/PublicGoodsPage";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "projects");
const indexable = SECTION !== undefined && isPublic(SECTION);

export const metadata: Metadata = {
  title: "Public goods",
  description: "Open code repositories built for the Hyperliquid ecosystem by independent teams, each read by a moderator before it is listed. Submit one, follow your submissions.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

const TABS: readonly PublicGoodsTab[] = ["list", "submit", "mine"];

/** The Public goods tab of the Projects section, at `/projects/public-goods` (`?tab=submit`, `?tab=mine`). */
export default async function PublicGoodsRoute({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const { tab } = await searchParams;
  const value = Array.isArray(tab) ? tab[0] : tab;
  return <PublicGoodsPage initialTab={TABS.includes(value as PublicGoodsTab) ? (value as PublicGoodsTab) : "list"} />;
}
