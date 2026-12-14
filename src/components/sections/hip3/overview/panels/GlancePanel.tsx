"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell, type RibbonLine } from "@/components/socle/Ribbon";
import { formatBasisPoints, formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Hip3Glance, Hip3Overview } from "@/services/hip3";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pctText } from "../../shared/labels";
import type { Hip3Read } from "../read";

const pick = (answer: Hip3Overview) => answer.glance;
const EXPECTED = ["hyperliquid", "hypedexer"] as const;
const isEmpty = (data: Hip3Glance) => data.markets.listed === 0;

const usdOrDash = (value: number | null, reason: string) => (value === null ? <NoData reason={reason} /> : formatUsdFigure(value));

/**
 * The size of HIP-3 at a glance, in one ribbon: the volume and the open interest of its markets next to the native
 * ones, the DEXs, the markets and the fees. The fees come from the data provider and may not be read: that cell is a
 * dash with its reason, the others stay.
 */
export function GlancePanel({ read }: { read: Hip3Read }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const g = read.data?.glance.data ?? null;

  const split = (hip3: number | null, native: number | null) => (hip3 !== null && native !== null ? [{ value: hip3, tone: "hip3" as const }, { value: native, tone: "native" as const }] : undefined);
  const lines = (hip3: number | null, native: number | null, share: number | null, label: string): RibbonLine[] => [
    { label: "HIP-3", value: usdOrDash(hip3, `${label} of the HIP-3 markets is not read`), share: share === null ? undefined : pctText(share) },
    { label: "Native", value: usdOrDash(native, `${label} of the native markets is not read`), share: share === null ? undefined : pctText(1 - share) },
  ];
  const feesCover = g && g.fees.markets > 0 && g.fees.markets < g.markets.listed ? `Fees cover ${formatCount(g.fees.markets)} of ${formatCount(g.markets.listed)} markets` : null;
  const claim = g && g.volumeUsd !== null && g.oiUsd !== null ? `HIP-3 traded ${formatUsdFigure(g.volumeUsd)} in 24 hours${g.volumeShare !== null ? `, ${pctText(g.volumeShare)} of all Hyperliquid perps` : ""}, with ${formatUsdFigure(g.oiUsd)} of open interest across ${formatCount(g.markets.live)} live markets.` : undefined;

  return (
    <Panel
      id="hip3-glance"
      title="HIP-3 at a glance"
      suffix="24h"
      flush
      skeleton="kpis"
      skeletonSize={5}
      emptyLabel="No HIP-3 market is listed"
      capture={{ filename: "hip3-at-a-glance", claim }}
      legend={feesCover && <Legend items={[{ label: feesCover }]} />}
      {...state}
    >
      {g && (
        <Ribbon count={5}>
          <RibbonCell label="Volume" value={usdOrDash(g.volumeUsd, "The volume of the HIP-3 markets is not read")} split={split(g.volumeUsd, g.native.volumeUsd)} lines={lines(g.volumeUsd, g.native.volumeUsd, g.volumeShare, "The volume")} />
          <RibbonCell label="Open interest" value={usdOrDash(g.oiUsd, "The open interest of the HIP-3 markets is not read")} split={split(g.oiUsd, g.native.oiUsd)} lines={lines(g.oiUsd, g.native.oiUsd, g.oiShare, "The open interest")} />
          <RibbonCell
            label="DEXs"
            value={formatCount(g.dexes.active)}
            split={[{ value: g.dexes.active, tone: "hip3" }, { value: g.dexes.halted, tone: "muted" }]}
            lines={[
              { label: "Active", value: formatCount(g.dexes.active) },
              { label: "Halted", value: formatCount(g.dexes.halted) },
            ]}
          />
          <RibbonCell
            label="Markets"
            value={formatCount(g.markets.live)}
            split={[{ value: g.markets.live, tone: "hip3" }, { value: g.markets.halted, tone: "muted" }]}
            lines={[
              { label: "Live", value: formatCount(g.markets.live) },
              { label: "Halted", value: formatCount(g.markets.halted) },
            ]}
          />
          <RibbonCell
            label="Fees"
            value={usdOrDash(g.fees.usd, "The fees are not read")}
            lines={[
              { label: "Trades", value: g.fees.trades === null ? <NoData reason="The trades are not read" /> : formatCount(g.fees.trades) },
              { label: "Fees / volume", value: g.fees.rateBp === null ? <NoData reason="The fees are not read" /> : `${formatBasisPoints(g.fees.rateBp / 1e4, { decimals: 2, signed: false })} bp` },
            ]}
          />
        </Ribbon>
      )}
    </Panel>
  );
}
