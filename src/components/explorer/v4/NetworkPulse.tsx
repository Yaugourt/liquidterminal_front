"use client";

import { memo, useMemo } from "react";
import { KpiRibbon, SourceBadge, sourceStatus, combinedSourceStatus, type KpiCell } from "@/components/common";
import { useExplorerStore } from "@/services/explorer";
import {
  useActiveTraders24h,
  useTotalFills24h,
} from "@/services/indexer/overview";
import { useVaults } from "@/services/explorer/vault/hooks/useVaults";
import { useValidators } from "@/services/explorer/validator";
import { useBuildersGlobalStats } from "@/services/indexer/builders/hooks/useBuildersGlobalStats";
import { useHLBridge } from "@/services/dashboard/hooks/useHLBridge";
import {
  compactHype,
  compactUsd,
  formatNumber,
} from "@/lib/formatters/numberFormatting";
import { useNumberFormat } from "@/store/number-format.store";

/**
 * NetworkPulse — KPI ribbon for /explorer V4.2.
 *
 * Split in two clearly labelled sub-ribbons so HyperCore (L1) data never
 * mixes with cross-chain bridge data:
 *
 *  - **HyperCore (L1)** — 6 cells fed by the canonical chain:
 *      block height (WS), trades/sec, active addresses, HYPE staked,
 *      vaults TVL, builder fees. No EVM data here.
 *  - **Cross-Chain Capital** — 2 cells fed by the USDC bridge (DefiLlama):
 *      total USDC bridged + net inflow 24h.
 *
 * EVM-only metrics (blocks count, contract count, gas) live elsewhere if/when
 * we decide to surface them — they don't belong in the Core pulse.
 */

const PLACEHOLDER = "—";

function formatCount(n: number | null | undefined, format: string): string {
  if (n == null || !Number.isFinite(n)) return PLACEHOLDER;
  return formatNumber(n, format as "US" | "EU" | "FR" | "PLAIN", {
    maximumFractionDigits: 0,
  });
}

/** Net inflow + latest TVL across every DefiLlama chainTvls (Arbitrum + L1).
 *  Net = sum of (latest - previous) deltas per chain. */
function computeBridgeNet24h(
  chainTvls:
    | Record<string, { tvl: { date: number; totalLiquidityUSD: number }[] }>
    | undefined,
): { net: number; latest: number } | null {
  if (!chainTvls) return null;
  let net = 0;
  let latest = 0;
  let touched = false;
  for (const chain of Object.values(chainTvls)) {
    const series = chain?.tvl;
    if (!series || series.length === 0) continue;
    const sorted = [...series].sort((a, b) => a.date - b.date);
    const last = sorted[sorted.length - 1];
    const prev = sorted[sorted.length - 2];
    latest += last.totalLiquidityUSD;
    if (prev) net += last.totalLiquidityUSD - prev.totalLiquidityUSD;
    touched = true;
  }
  return touched ? { net, latest } : null;
}

/**
 * The live block height, subscribed on its own: blocks land ~14 times a
 * second, and only this text needs to follow them, not the whole ribbon.
 */
function LiveBlockHeight() {
  // Fed by the canonical L1 websocket that `LiveActivity` (mounted on the same
  // page) connects; this only reads it.
  const currentBlockHeight = useExplorerStore((s) => s.currentBlockHeight);
  return <>{currentBlockHeight > 0 ? currentBlockHeight.toLocaleString() : PLACEHOLDER}</>;
}

/**
 * State of that block socket, so the cell never claims "live" while
 * `LiveActivity` shows it OFF. Static dot: an endless pulse costs frames.
 */
function LiveBlockStatus() {
  const connected = useExplorerStore((s) => s.isBlocksConnected);
  return (
    <span className="flex items-center gap-1.5">
      <span className={`w-1.5 h-1.5 rounded-full ${connected ? "bg-success" : "bg-danger"}`} />
      {connected ? "live" : "offline"}
    </span>
  );
}

export const NetworkPulse = memo(function NetworkPulse() {
  const { format } = useNumberFormat();

  const fills24h = useTotalFills24h();
  const traders24h = useActiveTraders24h();
  const fills = fills24h.data;
  const traders = traders24h.data;
  const { vaults, totalTvl: vaultsTvl, dataUpdatedAt: vaultsReadAt } = useVaults({
    limit: 1000,
    sortBy: "tvl",
  });
  const { stats: validatorStats, dataUpdatedAt: validatorsReadAt } = useValidators();
  const builders = useBuildersGlobalStats("24h");
  const builderStats = builders.stats;
  const { bridgeData, isLoading: bridgeLoading, error: bridgeError, isStale: bridgeStale } = useHLBridge();

  // Trades / sec averaged over the last 24h. `/indexer/overview/total-fills-24h`
  // is the canonical CLOB fill counter (perp + spot + HIP-3) — a Core metric,
  // unrelated to EVM transactions.
  const txPerSec = useMemo(() => {
    if (!fills?.value || !Number.isFinite(fills.value)) return null;
    return fills.value / 86_400;
  }, [fills?.value]);

  const bridge = useMemo(
    () => computeBridgeNet24h(bridgeData?.chainTvls),
    [bridgeData],
  );

  const activeVaults = vaults?.length ?? 0;
  const builderFees24h = builderStats?.current?.totalBuilderFees ?? null;
  const uniqueBuilders = builderStats?.current?.uniqueBuilders ?? null;
  const bridgeNetPositive = bridge ? bridge.net >= 0 : true;

  // HyperCore (L1) — canonical chain metrics, never EVM data.
  const coreCells: KpiCell[] = [
    {
      label: "Block height",
      value: <LiveBlockHeight />,
      sub: <LiveBlockStatus />,
    },
    {
      label: "Trades / sec · 24h",
      value: txPerSec != null ? txPerSec.toFixed(1) : PLACEHOLDER,
      sub: fills?.value ? `${compactHype(fills.value)} fills · 24h` : "—",
    },
    {
      label: "Active addr · 24h",
      value: traders?.value != null ? formatCount(traders.value, format) : PLACEHOLDER,
      sub:
        traders?.variationPct != null ? (
          <span className={traders.variationPct >= 0 ? "text-success" : "text-danger"}>
            {traders.variationPct >= 0 ? "+" : ""}
            {traders.variationPct.toFixed(1)}% vs prior 24h
          </span>
        ) : (
          "unique signers"
        ),
    },
    {
      label: "HYPE staked",
      // The hooks answer zeros until a first read: a dash is the honest figure then.
      value: compactHype(validatorsReadAt ? validatorStats?.totalHypeStaked : null),
      sub: validatorStats?.active ? `${validatorStats.active} validators` : "—",
      tone: "gold",
    },
    {
      label: "Vaults TVL",
      value: compactUsd(vaultsReadAt ? vaultsTvl : null),
      sub: activeVaults > 0 ? `${activeVaults} active vaults` : "—",
    },
    {
      label: "Builder fees · 24h",
      value: compactUsd(builderFees24h),
      sub: uniqueBuilders != null ? `${uniqueBuilders} active builders` : "—",
      tone: "gold",
    },
  ];

  // Cross-Chain Capital — USDC bridge (DefiLlama), kept separate from L1.
  const bridgeCells: KpiCell[] = [
    {
      label: "Total USDC bridged",
      value: compactUsd(bridge?.latest ?? null),
      sub: "Arbitrum + L1 chainTvls",
    },
    {
      label: "Bridge net · 24h",
      value: bridge ? `${bridgeNetPositive ? "+" : ""}${compactUsd(bridge.net)}` : PLACEHOLDER,
      sub: bridge ? `total ${compactUsd(bridge.latest)}` : "—",
      tone: bridgeNetPositive ? "success" : "danger",
    },
  ];

  return (
    <div className="space-y-3">
      <KpiRibbon
        header={{
          label: "HyperCore · L1",
          helper: "Canonical orderbook chain — trades, validators, vaults, builders",
          actions: (
            <SourceBadge
              source="hypedexer"
              status={combinedSourceStatus(fills24h, traders24h, builders)}
            />
          ),
        }}
        columns="grid-cols-2 sm:grid-cols-3 xl:grid-cols-6"
        cells={coreCells}
      />
      <KpiRibbon
        header={{
          label: "Cross-Chain Capital",
          helper: "USDC bridge (Arbitrum ↔ Hyperliquid L1)",
          actions: <SourceBadge source="defillama" status={sourceStatus(bridgeError, bridgeLoading, bridgeStale)} />,
        }}
        columns="grid-cols-1 sm:grid-cols-2"
        cells={bridgeCells}
      />
    </div>
  );
});
