import type { Metadata } from "next";
import { VaultPage } from "@/components/sections/vaults/vault/VaultPage";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "vaults");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

// The name of a vault is its leader's text: it never enters the title of the page.
export const metadata: Metadata = {
  title: "One vault",
  description: "One Hyperliquid vault by its address: value, net flow, gain and return by window, drawdown, terms, positions, depositors and ledger.",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
};

interface VaultRouteProps {
  searchParams: Promise<{ address?: string | string[]; view?: string | string[]; show?: string | string[] }>;
}

/** The page of the vault given by `?address=`; `?view=` opens on the Report, `?show=` on the charts or the tables. */
export default async function VaultRoute({ searchParams }: VaultRouteProps) {
  const { address, view, show } = await searchParams;
  const one = Array.isArray(address) ? address[0] : address;
  return <VaultPage address={(one ?? "").trim().toLowerCase()} initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
