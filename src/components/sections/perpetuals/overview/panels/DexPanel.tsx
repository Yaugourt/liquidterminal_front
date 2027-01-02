"use client";

import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { SourceId } from "@/components/socle/sources";
import { formatCount, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { DexBlock, DexSummary, PerpsOverview } from "@/services/perps";
import { doorToHip3 } from "../../shared/labels";
import { useBlockPanel } from "../../shared/useBlockPanel";
import type { OverviewRead } from "../useBlockPanel";

const EXPECTED: readonly SourceId[] = ["hyperliquid", "hypedexer"];
const pick = (overview: PerpsOverview) => overview.dexes;
const isEmpty = (data: DexBlock) => data.byDex.length === 0;

/** A line of the table: a DEX that trades, or the one line that counts the halted ones. */
type DexLine = { kind: "dex"; dex: DexSummary } | { kind: "halted"; dexes: readonly string[]; markets: number | null };

const nameOf = (dex: DexSummary) => (dex.dex === "native" ? "Native" : dex.dex);

function DexTip({ line }: { line: DexLine }) {
  if (line.kind === "halted") {
    return (
      <>
        <TipTitle>Halted DEXs</TipTitle>
        <span className="block">{line.dexes.join(", ")}</span>
        <TipLine>
          <TipFigure label="Halted or delisted HIP-3 markets" value={formatCount(line.markets)} />
        </TipLine>
      </>
    );
  }
  const { dex } = line;
  return (
    <>
      <TipTitle>
        {dex.dex === "native" ? "Native markets" : dex.dex}
        {dex.fullName ? ` · ${dex.fullName}` : ""}
      </TipTitle>
      <TipLine>
        <TipFigure label="Volume" value={formatUsdFigure(dex.volumeUsd)} />
        <TipFigure label="OI" value={formatUsdFigure(dex.oiUsd)} />
      </TipLine>
    </>
  );
}

/** O6, "By DEX": native first, then every HIP-3 DEX with a tradable market, and one line for the halted ones. */
export function DexPanel({ read }: { read: OverviewRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const dexes = read.data?.dexes.data ?? null;
  const hip3 = dexes ? dexes.byDex.filter((dex) => dex.dex !== "native") : [];
  const largest = hip3[0] ?? null;
  const halted = dexes?.haltedDexes ?? null;

  const lines: DexLine[] = dexes ? dexes.byDex.map((dex) => ({ kind: "dex" as const, dex })) : [];
  if (halted && halted.length > 0) lines.push({ kind: "halted", dexes: halted, markets: dexes?.haltedMarkets ?? null });

  return (
    <Panel
      id="perps-dexes"
      title="By DEX"
      suffix="24h"
      capture={{
        filename: "volume-by-dex",
        claim: largest && largest.volumeShare !== null && dexes?.activeDexes != null ? `The ${largest.dex} DEX carries ${formatShare(largest.volumeShare, 1)} of HIP-3 volume, across ${formatCount(dexes.activeDexes)} active HIP-3 DEXs.` : undefined,
      }}
      figures={
        dexes && (
          <Figures>
            <Figure label="Active HIP-3 DEXs" value={formatCount(dexes.activeDexes)} sub={halted ? `${formatCount(halted.length)} halted` : undefined} />
            <Figure label={largest ? `${largest.dex} share` : "Largest share"} value={formatShare(largest?.volumeShare ?? null, 1)} sub="of HIP-3 volume" size="sm" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Halted: no tradable market" }]} />}
      door={doorToHip3()}
      skeletonSize={8}
      {...state}
    >
      {dexes && (
        <DataTable
          fill
          phoneColumns={["dex", "volume"]}
          caption="Volume by DEX"
          rowHeight={38}
          rowId={(line) => (line.kind === "dex" ? line.dex.dex : "halted")}
          rows={lines}
          rowTip={(line) => <DexTip line={line} />}
          isDimmed={(line) => line.kind === "halted"}
          columns={[
            {
              id: "dex",
              header: "DEX",
              width: "minmax(0,1fr)",
              cell: (line) =>
                line.kind === "halted" ? (
                  <span className="text-text-secondary">{formatCount(line.dexes.length)} halted</span>
                ) : (
                  <span className="flex min-w-0 flex-col leading-4">
                    <span className="truncate">{nameOf(line.dex)}</span>
                    <small data-capture-hide className="truncate text-[12px] text-text-tertiary">{line.dex.fullName}</small>
                  </span>
                ),
            },
            { id: "volume", header: "Volume", width: "auto", numeric: true, cell: (line) => (line.kind === "dex" ? formatUsdFigure(line.dex.volumeUsd) : null) },
            { id: "oi", header: "OI", width: "auto", numeric: true, cell: (line) => (line.kind === "dex" ? formatUsdFigure(line.dex.oiUsd) : null) },
            { id: "markets", header: "Markets", width: "auto", numeric: true, cell: (line) => formatCount(line.kind === "dex" ? line.dex.markets : line.markets) },
          ]}
        />
      )}
    </Panel>
  );
}
