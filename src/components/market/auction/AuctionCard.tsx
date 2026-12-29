import { memo } from "react";
import { Gavel, Clock, ExternalLink, AlertCircle, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useAuctionTiming, usePerpAuctionTiming } from "@/services/market/auction";
import { useNumberFormat } from "@/store/number-format.store";
import { formatNumber } from "@/lib/formatters/numberFormatting";
import { Card } from "@/components/ui/card";
import { LoadingState } from "@/components/ui/loading-state";
import { HypeMark } from "@/components/common";
import { currentHref } from "@/lib/moved-pages";

interface AuctionCardProps {
  marketType: "spot" | "perp";
}

/**
 * Carte affichant les informations d'enchères en temps réel
 */
export const AuctionCard = memo(function AuctionCard({ marketType }: AuctionCardProps) {
  const spotAuction = useAuctionTiming();
  const perpAuction = usePerpAuctionTiming();

  const { auctionState, isLoading, error } = marketType === "spot" ? spotAuction : perpAuction;
  const { format } = useNumberFormat();

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-4 border border-danger/20 rounded-lg bg-danger/5">
        <div className="flex items-center gap-2 text-danger mb-2">
          <AlertCircle size={18} />
          <span className="text-sm font-medium">Failed to load data</span>
        </div>
      </div>
    );
  }

  return (
    <Card className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      {/* flex-wrap: in the 1/3 column (~248px at lg) the actions drop under the title. */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-6 px-4 pt-4">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${auctionState.isActive ? 'bg-success/10 text-success' : 'bg-gold/10 text-gold'}`}>
            <Gavel size={16} />
          </div>
          <div>
            <h3 className="text-xs font-medium text-text-primary tracking-tight">Auction Status</h3>
            <div className="flex items-center gap-1.5 mt-0.5">
              <div className={`w-1.5 h-1.5 rounded-full ${auctionState.isActive ? 'bg-success animate-pulse' : 'bg-gold'}`} />
              <span className={`text-label ${auctionState.isActive ? 'text-success' : 'text-gold'}`}>
                {auctionState.isActive ? "LIVE NOW" : "UPCOMING"}
              </span>
            </div>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <Link
            href={marketType === "perp" ? "/hip3/auctions" : currentHref("/market/spot/auction")}
            className="shrink-0 flex items-center gap-1 text-[11px] font-medium text-brand hover:text-brand-hover transition-colors"
          >
            View all
            <ArrowRight size={12} />
          </Link>

          <Link
            href={marketType === "spot"
              ? "https://app.hyperliquid.xyz/deploySpot"
              : "https://app.hyperliquid.xyz/deployPerp"}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-brand bg-brand/5 hover:bg-brand/10 rounded-lg border border-brand/10 transition-colors"
          >
            Participate
            <ExternalLink size={12} />
          </Link>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col justify-center px-4 pb-4">
        {isLoading ? (
          <LoadingState size="sm" withCard={false} />
        ) : (
          <div className="space-y-6">

            {/* Price & Timer */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-text-tertiary font-medium mb-1">Current Price</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-bold text-text-primary tracking-tight tabular-nums">
                    {auctionState.currentPrice === null ? "—" : formatNumber(auctionState.currentPrice, format, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    <HypeMark size="xs" className="text-xs font-medium text-text-secondary ml-1" />
                  </span>
                </div>
                <p className="text-label text-text-tertiary mt-0.5">
                  ≈ {auctionState.currentPriceUSD === null ? "—" : formatNumber(auctionState.currentPriceUSD, format, { minimumFractionDigits: 2, currency: '$', showCurrency: true })}
                </p>
              </div>

              <div className="text-right">
                <p className="text-xs text-text-tertiary font-medium mb-1">
                  {auctionState.isActive ? "Time Remaining" : "Starts In"}
                </p>
                <div className="flex items-center justify-end gap-2 text-text-primary">
                  <Clock className="w-4 h-4 text-gold" />
                  <span className="text-lg font-medium tracking-tight tabular-nums">
                    {auctionState.isActive ? auctionState.timeRemaining : auctionState.nextAuctionStart ?? "—"}
                  </span>
                </div>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="flex justify-between text-label text-text-tertiary">
                <span>Start</span>
                <span>{auctionState.progressPercentage.toFixed(0)}% Complete</span>
                <span>End</span>
              </div>
              <div className="h-2 bg-surface-2 rounded-full overflow-hidden border border-border-default">
                <div
                  className={`h-full rounded-full transition-all duration-500 ease-out ${
                    auctionState.progressPercentage < 30 ? 'bg-danger' :
                    auctionState.progressPercentage < 70 ? 'bg-gold' :
                    'bg-success'
                  }`}
                  style={{ width: `${auctionState.progressPercentage}%` }}
                />
              </div>
            </div>

            {/* Footer Info */}
            <div className="pt-4 border-t border-border-subtle">
              <div className="flex items-center justify-between text-xs">
                <span className="text-text-tertiary">Last Auction</span>
                <div className="flex items-center gap-2">
                  {auctionState.lastAuctionPrice === null ? (
                    <span className="text-text-primary font-medium">—</span>
                  ) : (
                    <>
                      <span className="text-gold font-medium">{auctionState.lastAuctionName}</span>
                      <span className="text-text-secondary">•</span>
                      <span className="text-text-primary font-medium">{formatNumber(auctionState.lastAuctionPrice, format)} HYPE</span>
                    </>
                  )}
                </div>
              </div>
            </div>

          </div>
        )}
      </div>
    </Card>
  );
});
