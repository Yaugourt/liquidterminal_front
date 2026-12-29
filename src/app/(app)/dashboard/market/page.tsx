"use client";

import { MoversCard } from "@/components/dashboard/MoversCard";
import { AuctionsPanel } from "@/components/dashboard/AuctionsPanel";
import { LiquidationsPanel } from "@/components/dashboard/LiquidationsPanel";
import { TwapPanel } from "@/components/dashboard/TwapPanel";
import { BuildersConcentrationCard } from "@/components/dashboard/BuildersConcentrationCard";
import { Hip3MarketsPanel } from "@/components/dashboard/Hip3MarketsPanel";
import {
  Hip3PastAuctionsCard,
  Hip3TopDeployersCard,
} from "@/components/dashboard/Hip3AuctionRow";
import { Hip4OutcomesCard } from "@/components/dashboard/Hip4OutcomesCard";
import { TraderPnlCard } from "@/components/dashboard/TraderPnlCard";
import { MarketVolumeCard } from "@/components/dashboard/MarketVolumeCard";
import { NetworkGrowthSection } from "@/components/dashboard/NetworkGrowthSection";
import { SectionHead } from "@/components/dashboard/SectionHead";
import { currentHref } from "@/lib/moved-pages";

/**
 * Dashboard · Market — the venues and what trades on them.
 *
 * Section flow: perpetuals & HIP-3 · spot markets · live activity · HIP-4.
 * Every module here already existed on the single-scroll dashboard; nothing
 * was redesigned, they simply stopped competing with capital and ecosystem.
 */
export default function DashboardMarket() {
  return (
    <div className="space-y-8">
      {/* Perpetuals & HIP-3 : trending + markets, then auctions & deployers */}
      <section className="space-y-2.5">
        <SectionHead
          title="Perpetuals & HIP-3"
          subtitle="Trending perpetuals · HIP-3 markets · auctions & deployers"
          linkLabel="All perpetuals →"
          linkHref={currentHref("/market/perp")}
        />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <MoversCard market="perp" />
          <Hip3MarketsPanel />
        </div>
        {/* Three columns from xl only: at 1024 a third of the content column is
            ~200px, which no dense table survives. At lg the two auction cards
            pair up and the deployers table takes the full row. */}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,0.85fr)_minmax(0,1.3fr)] gap-4">
          <AuctionsPanel market="perp" />
          <Hip3PastAuctionsCard />
          <div className="lg:col-span-2 xl:col-span-1 min-w-0 flex flex-col [&>*]:flex-1">
            <Hip3TopDeployersCard />
          </div>
        </div>
      </section>

      {/* Spot Markets : movers + listing auction + builders concentration */}
      <section className="space-y-2.5">
        <SectionHead
          title="Spot Markets"
          subtitle="Trending spot · live listing auction · builder fees concentration"
          linkLabel="All spot →"
          linkHref={currentHref("/market/spot")}
        />
        {/* Same pairing as above: movers + auction at lg, builders on their own row. */}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_264px_minmax(0,1fr)] gap-4">
          <MoversCard market="spot" />
          <AuctionsPanel market="spot" />
          <div className="lg:col-span-2 xl:col-span-1 min-w-0 flex flex-col [&>*]:flex-1">
            <BuildersConcentrationCard />
          </div>
        </div>
      </section>

      {/* Live Activity : liquidations + TWAPs */}
      <section className="space-y-2.5">
        <SectionHead
          title="Live Activity"
          subtitle="Liquidations, TWAPs & orderflow pressure"
          linkLabel="All liquidations →"
          linkHref={currentHref("/explorer/liquidations")}
        />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <LiquidationsPanel />
          <TwapPanel />
        </div>
      </section>

      {/* Market-wide volume trend */}
      <section className="space-y-2.5">
        <SectionHead
          title="Market volume"
          subtitle="Total traded volume per day · trailing 10d"
        />
        <MarketVolumeCard />
      </section>

      {/* Self-sampled growth trends (OI, active users) - appear once accrued */}
      <NetworkGrowthSection />

      {/* Trader PnL by market */}
      <section className="space-y-2.5">
        <SectionHead
          title="Trader flows"
          subtitle="Where traders made and lost money, net realized · 10d"
        />
        <TraderPnlCard />
      </section>

      {/* HIP-4 Outcomes */}
      <section className="space-y-2.5">
        <SectionHead
          title="HIP-4 Outcomes"
          subtitle="Prediction-market positions"
          linkLabel="All outcome markets →"
          linkHref={currentHref("/market/hip4")}
        />
        <Hip4OutcomesCard />
      </section>
    </div>
  );
}
