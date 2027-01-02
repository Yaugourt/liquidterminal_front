import type { Metadata } from "next";
import { ValidatorPage } from "@/components/sections/validators/validator/ValidatorPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "validators");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

// What the address asks for never enters the title: it may be anything, and a name can be withheld.
export const metadata: Metadata = {
  title: "One validator",
  description: "A validator of Hyperliquid by its address: stake and rank, commission, reward rate, uptime, own stake, and what the largest stakers do with it.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

interface ValidatorRouteProps {
  searchParams: Promise<{ address?: string | string[]; view?: string | string[]; show?: string | string[] }>;
}

/** The page of the validator given by `?address=` (its own address or its signer's; the largest one without it); `?view=` opens on the Report, `?show=` on its charts or its tables. */
export default async function ValidatorRoute({ searchParams }: ValidatorRouteProps) {
  const { address, view, show } = await searchParams;
  const one = (Array.isArray(address) ? address[0] : address)?.trim().toLowerCase();
  return <ValidatorPage address={one ?? ""} initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
