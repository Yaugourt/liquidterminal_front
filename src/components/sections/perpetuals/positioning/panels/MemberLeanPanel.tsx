"use client";

import { useMemo } from "react";
import { DotKey, DotRows, TickKey, type DotLane } from "@/components/socle/charts/DotRows";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatPct, formatUsdFigure, truncateAddress } from "@/lib/formatters/numberFormatting";
import type { PerpsPositioning, PositioningPickedBy } from "@/services/perps";
import { leanRadius, memberLean, MIN_LEAN_WALLETS } from "../charts-model";
import { COHORT_NOT_MARKET } from "../model";
import { usePositioningPanel, type PositioningRead } from "../usePositioningPanel";

const pick = (answer: PerpsPositioning) => answer.members;
const PICKED: Record<PositioningPickedBy, string> = { volume: "By volume", result: "By result", both: "Both" };
const percent = (share: number) => formatPct(share, { decimals: 0 });

/**
 * "Lean of each top trader": one dot a wallet at the long part of what it holds now, in the list that put it in the
 * cohort, its area following the value of its positions. It says whether a lean is shared or comes from a few large
 * wallets. It describes what the group holds, never how it did.
 */
export function MemberLeanPanel({ read }: { read: PositioningRead }) {
  const state = usePositioningPanel(read, pick);
  const rows = read.data?.members.data?.rows ?? null;
  const lean = useMemo(() => (rows ? memberLean(rows) : null), [rows]);
  const phone = useIsPhone();
  const tooFew = rows !== null && (lean?.wallets ?? 0) < MIN_LEAN_WALLETS;
  const lanes = useMemo<DotLane[]>(
    () =>
      lean
        ? lean.groups.map((group) => ({
            id: group.id,
            label: PICKED[group.id],
            sub: phone ? formatCount(group.dots.length) : `${formatCount(group.dots.length)} wallets`,
            points: group.dots.map((dot) => ({ id: dot.address, value: dot.share, tone: "accent" as const, radius: leanRadius(dot.grossUsd, lean.largestGrossUsd) })),
            mark: group.median,
            value: percent(group.median),
          }))
        : [],
    [lean, phone]
  );
  const dotOf = (address: string) => lean?.groups.flatMap((group) => group.dots).find((dot) => dot.address === address);

  return (
    <Panel
      id="perps-pos-member-lean"
      title="Lean of each top trader"
      suffix="long share, now"
      emptyLabel={`Fewer than ${MIN_LEAN_WALLETS} wallets hold a position`}
      capture={{
        filename: "positioning-lean-by-trader",
        claim: lean ? `${formatCount(lean.moreLong)} of ${formatCount(lean.wallets)} top traders hold more long than short; the middle wallet is ${percent(lean.median)} long.` : undefined,
      }}
      figures={
        lean &&
        !tooFew && (
          <Figures>
            <Figure label="Middle wallet" value={percent(lean.median)} sub="long" />
            <Figure size="sm" label="More long than short" value={formatCount(lean.moreLong)} sub={`of ${formatCount(lean.wallets)} wallets`} />
          </Figures>
        )
      }
      legend={
        lean &&
        !tooFew && (
          <>
            <Legend>
              <DotKey tone="accent">One wallet; area: value of its positions</DotKey>
              <TickKey>Middle wallet of the line</TickKey>
            </Legend>
            <Legend items={[{ label: "Long over long plus short; 50% is an even book" }]} />
            <Legend items={[{ label: "In the cohort by 24h volume, by 24h result, or both" }]} />
            {lean.empty > 0 && <Legend items={[{ label: `${formatCount(lean.empty)} with no position not drawn` }]} />}
            <Legend items={[{ label: COHORT_NOT_MARKET }]} />
          </>
        )
      }
      skeleton="block"
      reserveHeight={212}
      {...state}
      status={tooFew ? "empty" : state.status}
    >
      {lean && !tooFew && (
        <DotRows
          lanes={lanes}
          domain={[0, 1]}
          reference={0.5}
          formatTick={percent}
          labelWidth={phone ? 92 : 150}
          valueWidth={phone ? 44 : 60}
          valueHead="Middle"
          laneHeight={56}
          label="Long share of each top trader's positions, by the list that put the wallet in the cohort"
          describe={(lane, point) => {
            const dot = dotOf(point.id);
            return dot ? `${PICKED[lane.id as PositioningPickedBy]}, wallet ${truncateAddress(dot.address)}, ${percent(dot.share)} long of ${formatUsdFigure(dot.grossUsd)}` : "";
          }}
          tip={(_, point) => {
            const dot = dotOf(point.id);
            if (!dot) return null;
            return (
              <>
                <TipTitle>{truncateAddress(dot.address)}</TipTitle>
                <TipLine>
                  <TipFigure label="Long share" value={percent(dot.share)} />
                  <TipFigure label="Positions" value={formatCount(dot.positions)} />
                </TipLine>
                <TipLine>
                  <TipFigure label="Long" value={formatUsdFigure(dot.longUsd)} />
                  <TipFigure label="Short" value={formatUsdFigure(dot.shortUsd)} />
                </TipLine>
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
