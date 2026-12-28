"use client";

import Link from "next/link";
import { useTopTraders } from "@/services/market/toptraders";
import { useActiveUsers } from "@/services/market/activeusers";
import { formatLargeNumber } from "@/lib/formatters/numberFormatting";
import { DollarSign, Trophy, Crown, Zap, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { InlineSpinner } from "@/components/ui/inline-spinner";
import { KpiRibbon, type KpiCell } from "@/components/common";

/** "+$5 K" / "-$5 K": the sign sits in front of the currency, never between. */
const signedUsd = (value: number): string =>
  `${value < 0 ? "" : "+"}${formatLargeNumber(value, { prefix: "$" })}`;

/** Wallets behind each sum of the stats row. */
const TOP_TRADERS = 50;
const ACTIVE_USERS = 100;

interface NotableWalletCardProps {
  label: string;
  icon: LucideIcon;
  color: string;
  bgColor: string;
  borderColor: string;
  walletAddress: string | null;
  stat: string | null;
  statColor: string;
}

function NotableWalletCard({
  label,
  icon: Icon,
  color,
  bgColor,
  borderColor,
  walletAddress,
  stat,
  statColor,
}: NotableWalletCardProps) {
  const truncate = (addr: string) => `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  return (
    <Card className={`p-4 border ${borderColor} ${bgColor}`}>
      <div className="flex items-center gap-2 mb-2">
        <Icon className={`h-4 w-4 ${color}`} />
        <span className={`text-xs font-medium ${color}`}>{label}</span>
      </div>
      {walletAddress ? (
        <div className="flex flex-col gap-1">
          <Link
            href={`/market/tracker/wallet/${walletAddress}`}
            className="text-sm text-text-primary hover:text-brand transition-colors truncate"
          >
            {truncate(walletAddress)}
          </Link>
          <span className={`text-xs font-medium ${statColor}`}>{stat}</span>
        </div>
      ) : (
        <span className="text-text-tertiary text-sm">No data</span>
      )}
    </Card>
  );
}

export function TrackerStatsBar() {
  const { traders, isLoading: tradersLoading } = useTopTraders({ sort: 'pnl_pos', limit: TOP_TRADERS });
  const { traders: volumeTraders, isLoading: volumeLoading } = useTopTraders({ sort: 'volume', limit: 1 });
  const { traders: tradeCountTraders, isLoading: tradeCountLoading } = useTopTraders({ sort: 'trades', limit: 1 });
  const { users, isLoading: usersLoading } = useActiveUsers({ hours: 24, limit: ACTIVE_USERS });

  const isLoading = tradersLoading || usersLoading || volumeLoading || tradeCountLoading;

  const totalPnl24h = traders.reduce((sum, t) => sum + t.totalPnl, 0);
  const totalVolume24h = traders.reduce((sum, t) => sum + t.totalVolume, 0);
  const totalFills24h = users.reduce((sum, u) => sum + u.fill_count, 0);

  const topPnlTrader = traders[0];
  const topVolumeTrader = volumeTraders[0];
  const topTradeCountTrader = tradeCountTraders[0];
  const mostActiveUser = users[0];

  if (isLoading) {
    return (
      <Card className="p-6">
        <div className="flex items-center justify-center gap-3">
          <InlineSpinner className="w-5 h-5 text-brand" />
          <span className="text-text-tertiary text-sm">Loading tracker stats...</span>
        </div>
      </Card>
    );
  }

  const statsCells: KpiCell[] = [
    // Sums over the ranked wallets, never the whole market; an empty ranking was not read, so it has no sum.
    { label: `24h Volume (Top ${TOP_TRADERS})`, value: traders.length ? formatLargeNumber(totalVolume24h, { prefix: "$" }) : "—" },
    { label: `24h PnL (Top ${TOP_TRADERS})`, value: traders.length ? signedUsd(totalPnl24h) : "—" },
    { label: `24h Fills (Top ${ACTIVE_USERS})`, value: users.length ? formatLargeNumber(totalFills24h) : "—" },
  ];

  return (
    <div className="space-y-4">
      {/* Stats Row */}
      <KpiRibbon cells={statsCells} />

      {/* Notable Wallets Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <NotableWalletCard
          label="Top PnL"
          icon={Crown}
          color="text-gold"
          bgColor="bg-gold/10"
          borderColor="border-gold/20"
          walletAddress={topPnlTrader?.user ?? null}
          stat={topPnlTrader ? signedUsd(topPnlTrader.totalPnl) : null}
          statColor="text-success"
        />
        <NotableWalletCard
          label="Top Volume"
          icon={DollarSign}
          color="text-brand"
          bgColor="bg-brand/10"
          borderColor="border-brand/20"
          walletAddress={topVolumeTrader?.user ?? null}
          stat={topVolumeTrader ? formatLargeNumber(topVolumeTrader.totalVolume, { prefix: "$" }) : null}
          statColor="text-brand"
        />
        <NotableWalletCard
          label="Most Trades"
          icon={Zap}
          color="text-brand"
          bgColor="bg-brand/10"
          borderColor="border-brand/20"
          walletAddress={topTradeCountTrader?.user ?? null}
          stat={topTradeCountTrader ? `${formatLargeNumber(topTradeCountTrader.tradeCount)} trades` : null}
          statColor="text-brand"
        />
        <NotableWalletCard
          label="Most Active"
          icon={Trophy}
          color="text-brand"
          bgColor="bg-brand/10"
          borderColor="border-brand/20"
          walletAddress={mostActiveUser?.user ?? null}
          stat={mostActiveUser ? `${formatLargeNumber(mostActiveUser.fill_count)} fills` : null}
          statColor="text-brand"
        />
      </div>
    </div>
  );
}
