"use client";

import { memo, useMemo } from "react";
import {
  OverviewModule,
  ModuleTable,
  ModuleTableRow,
  ModuleAsset,
  DataStatus,
} from "@/components/common";
import { useTrendingSpotTokens } from "@/services/market/spot/hooks/useSpotMarket";
import { useTrendingPerpMarkets } from "@/services/market/perp/hooks/usePerpMarket";
import { useNativePerpLive } from "@/services/market/perpDex/hooks";
import type { SpotToken } from "@/services/market/spot/types";
import type { PerpMarketData } from "@/services/market/perp/types";
import { compactUsd, formatNumber } from "@/lib/formatters/numberFormatting";
import { useNumberFormat, type NumberFormatType } from "@/store/number-format.store";
import { currentHref } from "@/lib/moved-pages";

/**
 * MoversCard — top tokens d'un marché (spot OU perp) sur le Dashboard.
 *
 * Aligné sur le pattern dashboard V4 (`OverviewModule` + `ModuleTable` +
 * `ModuleAsset`) — même primitif que `VaultsModule` / `ValidatorsModule` /
 * `BuildersModule`. Quand le token a un `logo` URL on le passe en `Image`
 * dans le wrapper `ModuleAsset`, sinon fallback 2 initiales.
 */

type Market = "spot" | "perp";

const TOP_N = 5;

function fmtPrice(price: number, format: NumberFormatType): string {
  if (price >= 1000) {
    return formatNumber(price, format, {
      maximumFractionDigits: 0,
      currency: "$",
      showCurrency: true,
    });
  }
  if (price >= 1) {
    return formatNumber(price, format, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      currency: "$",
      showCurrency: true,
    });
  }
  return formatNumber(price, format, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
    currency: "$",
    showCurrency: true,
  });
}

/**
 * Fewer decimals as the move grows ("+9.87%", "+12.3%", "+123%"): every value
 * fits the 72 px column in six characters. Two decimals clipped a ±10 % mover
 * at 64 px.
 */
function SignedPct({ value }: { value: number }) {
  const positive = value >= 0;
  const abs = Math.abs(value);
  const decimals = abs < 10 ? 2 : abs < 100 ? 1 : 0;
  return (
    <span className={`mono ${positive ? "text-success" : "text-danger"}`}>
      {positive ? "+" : ""}
      {value.toFixed(decimals)}%
    </span>
  );
}

export const MoversCard = memo(function MoversCard({ market }: { market: Market }) {
  const { format } = useNumberFormat();

  const spot = useTrendingSpotTokens(TOP_N, "volume", "desc");
  const perp = useTrendingPerpMarkets(TOP_N, "volume", "desc");

  const { data, isLoading, isRefreshing, error, refetch, dataUpdatedAt } =
    market === "spot" ? spot : perp;
  const isSpot = market === "spot";

  // Perp rows are polled (up to 20 s old); the allDexsAssetCtxs socket the
  // page already has open (HIP-3 panels) overlays live price, 24h change and
  // volume on them. The set of rows stays the poll's, re-ranked by live volume.
  const live = useNativePerpLive(!isSpot);
  const rows = useMemo(() => {
    const top = (data ?? []).slice(0, TOP_N);
    if (isSpot || !live) return top;
    return (top as PerpMarketData[])
      .map((row) => {
        const l = live.get(row.name);
        return l ? { ...row, price: l.price, change24h: l.change24h, volume: l.volume } : row;
      })
      .sort((a, b) => b.volume - a.volume);
  }, [data, live, isSpot]);
  // The socket only refreshes rows the poll brought: with no row, nothing is live.
  const isLive = !isSpot && live !== null && rows.length > 0;

  return (
    <OverviewModule
      title={isSpot ? "Trending Spot" : "Trending Perpetuals"}
      tag={rows.length ? `${rows.length} markets` : undefined}
      viewAllLabel={isSpot ? "All spot" : "All perp"}
      href={currentHref(`/market/${market}`)}
      actions={
        isLive ? (
          <DataStatus variant="live" />
        ) : (
          <DataStatus
            variant="polled"
            updatedAt={dataUpdatedAt}
            isRefreshing={isRefreshing}
            onRefresh={refetch}
          />
        )
      }
    >
      {/* Declared widths switch the table to `table-fixed`: the asset name
          truncates rather than widening the table past its card. */}
      <ModuleTable
        columns={[
          { header: isSpot ? "Token" : "Asset" },
          { header: "Price", width: 84 },
          { header: "24h", width: 72 },
          { header: "Volume", width: 84, className: "hidden sm:table-cell" },
        ]}
      >
        {rows.length === 0 && (
          <tr>
            <td colSpan={3} className="px-4 py-2.5 text-[12px] text-text-tertiary">
              {isLoading ? "…" : error ? "Markets unavailable right now" : "No market"}
            </td>
            <td className="hidden sm:table-cell" />
          </tr>
        )}
        {rows.map((row, idx) => {
          const r = row as SpotToken | PerpMarketData;
          // Composite key: the upstream perp feed occasionally returns two
          // entries sharing the same `name` (HYPE perp + a namespaced
          // variant); `name + idx` keeps React keys unique either way.
          return (
            <ModuleTableRow
              key={`${market}-${r.name}-${idx}`}
              href={`/market/${market}/${encodeURIComponent(r.name)}`}
              cells={[
                <ModuleAsset
                  key="token"
                  assetName={r.name}
                  kind={isSpot ? "spot" : "auto"}
                  name={r.name}
                />,
                <span key="price" className="mono text-text-primary">
                  {fmtPrice(r.price, format)}
                </span>,
                <SignedPct key="change" value={r.change24h} />,
                <span key="volume" className="mono text-text-secondary">
                  {compactUsd(r.volume)}
                </span>,
              ]}
            />
          );
        })}
      </ModuleTable>
    </OverviewModule>
  );
});
