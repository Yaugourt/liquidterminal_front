import type { Metadata } from "next";
import { marketFromSegment } from "@/components/sections/perpetuals/market/model";
import { PerpetualsMarketPage } from "@/components/sections/perpetuals/market/PerpetualsMarketPage";
import { splitMarketId } from "@/components/socle/DexTag";
import { parsePanelView } from "@/components/socle/panel-view";
import { parseViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, isPublic } from "@/lib/sidebar-config";

const SECTION = HL_SECTIONS.find((section) => section.id === "perpetuals");
// While the section is `preview` in the registry the page answers a direct visit and tells crawlers to stay out.
const indexable = SECTION !== undefined && isPublic(SECTION);

type Params = Promise<{ coin: string }>;

/** The title names the market as the tables do: `SOXL xyz`, `BTC`. */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { name, dex } = splitMarketId(marketFromSegment((await params).coin));
  const label = dex ? `${name} ${dex}` : name;
  return {
    title: `${label} perpetual`,
    description: `The ${label} perpetual market on Hyperliquid: price, funding and open interest history, liquidations, the cost of trading, large trades and TWAP orders.`,
    robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
  };
}

/**
 * The page of one perpetual market, under the Perpetuals section (not a tab). The static tab routes of the section
 * (`/perpetuals/markets`, `/perpetuals/funding`, ...) keep priority over this dynamic segment. A HIP-3 id holds a
 * colon (`xyz:SP500`): the address is written with the colon and the encoded form (`xyz%3ASP500`) opens the same page.
 */
export default async function PerpetualsMarketRoute({ params, searchParams }: { params: Params; searchParams: Promise<{ view?: string | string[]; show?: string | string[] }> }) {
  const [{ coin }, { view, show }] = await Promise.all([params, searchParams]);
  return <PerpetualsMarketPage market={marketFromSegment(coin)} initialView={parseViewMode(view)} initialShow={parsePanelView(show)} />;
}
