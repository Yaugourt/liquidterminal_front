"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { RankBar } from "@/components/socle/RankBar";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Hip3DexPage } from "@/services/hip3";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { bpText, signedBpText } from "../../shared/labels";
import { MarketLink } from "../MarketLink";
import type { Hip3DexPageRead } from "../read";

const pick = (answer: Hip3DexPage) => answer.oracle;
const EXPECTED = ["hyperliquid"] as const;

/**
 * How far the live markets' marks sit from the oracle prices the builder feeds, in basis points: the gap weighted by
 * open interest (or the median when one market moves the average), the plain median, how many markets are over the
 * threshold, and the eight widest gaps. A DEX with no live market has no mark to compare, so the page says that in one
 * line instead of drawing this panel.
 */
export function OraclePanel({ read, dex }: { read: Hip3DexPageRead; dex: string }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const oracle = read.data?.oracle.data ?? null;
  if (!oracle) return null;
  const weighted = oracle.weighted;
  const lead = weighted.flip ? weighted.med : weighted.head;
  const leadLabel = weighted.headKind === "med" || weighted.flip ? "Weighted median gap" : "Weighted gap";
  const widest = oracle.widest[0] ?? null;
  const claim = lead !== null ? `The mark price of ${dex} sits ${bpText(lead)} bp from its oracle${weighted.headKind === "med" || weighted.flip ? " at the weighted median" : ", weighted by open interest"}; ${formatCount(oracle.over.count)} of ${formatCount(oracle.compared)} markets are over ${oracle.thresholdBp} bp.` : undefined;

  return (
    <Panel
      id="hip3-dex-oracle"
      title="Gap to the oracle"
      suffix="bp"
      capture={{ filename: `hip3-dex-${dex}-oracle`, claim }}
      figures={
        <Figures>
          <Figure label={leadLabel} value={lead === null ? <NoData reason="No market has both a mark and an oracle price" /> : bpText(lead)} sub={weighted.headKind === "avg" && !weighted.flip ? "weighted by open interest" : "weighted by open interest, median"} />
          <Figure label="Median" size="sm" value={oracle.medianBp === null ? <NoData reason="No market has both a mark and an oracle price" /> : bpText(oracle.medianBp)} sub="plain, over markets" />
          <Figure label={`Over ${oracle.thresholdBp} bp`} size="sm" value={`${formatCount(oracle.over.count)} of ${formatCount(oracle.compared)}`} sub={`${formatUsdFigure(oracle.over.oiUsd)} of open interest`} />
        </Figures>
      }
      legend={
        <Legend
          items={[
            { label: "Mark against oracle; above the oracle is positive" },
            ...(oracle.staleRows > 0 ? [{ label: `${formatCount(oracle.staleRows)} of the rows come from the provider's last tour` }] : []),
            ...(oracle.compared < oracle.markets ? [{ label: `${formatCount(oracle.compared)} of ${formatCount(oracle.markets)} live markets have both prices` }] : []),
          ]}
        />
      }
      emptyLabel="No gap to read"
      skeleton="rows"
      skeletonSize={6}
      reserveHeight={220}
      {...state}
    >
      {oracle.widest.length > 0 ? (
        <RankBar
          caption={`Widest gaps between mark and oracle on ${dex}`}
          head={["Market", "", "Gap bp"]}
          rows={oracle.widest.map((row) => ({
            id: row.market,
            label: <MarketLink id={row.market} />,
            segments: [{ value: Math.abs(row.gapBp), tone: "hip3" }],
            value: signedBpText(row.gapBp),
          }))}
        />
      ) : (
        <p className="py-2 text-[13px] leading-5 text-text-secondary">{widest === null ? "No market has both a mark and an oracle price." : ""}</p>
      )}
    </Panel>
  );
}
