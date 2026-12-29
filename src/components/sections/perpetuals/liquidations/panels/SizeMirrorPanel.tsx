"use client";

import { useMemo } from "react";
import { FlowBars } from "@/components/socle/charts/FlowBars";
import { Figure, Figures } from "@/components/socle/Figure";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatShare, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { LiquidationClasses, PerpsLiquidations } from "@/services/perps";
import { LARGE_FROM_USD, SMALL_UNDER_USD, sizeMirror, type Part } from "../charts-model";
import { smallShare, windowTitle } from "../model";
import { useLiquidationsPanel } from "../useLiquidationsPanel";
import type { LiquidationsRead } from "../useLiquidationsRead";

const HEIGHT = 220;
const WORDS = { name: "Size", left: "Events", right: "Dollars", end: "Share" };
const TONES = { left: "bg-series-1", right: "bg-series-4" };

const pick = (answer: PerpsLiquidations) => answer.classes;
const isEmpty = (data: LiquidationClasses) => sizeMirror(data).events === 0;

/** The two shares of a row in the width of one figure: "38% / 2%". */
const both = (events: number | null, usd: number | null) => `${formatShare(events, 1)} / ${formatShare(usd, 1)}`;

const partFigure = (label: string, part: Part, size?: "sm") => <Figure label={label} value={`${smallShare(part.eventShare)} of events`} sub={`${smallShare(part.usdShare)} of the dollars`} size={size} />;

/**
 * For each size of liquidation, its part of the events against its part of the dollars, mirrored on one scale:
 * whether the amount comes from many small ones or a few large ones.
 */
export function SizeMirrorPanel({ read }: { read: LiquidationsRead }) {
  const state = useLiquidationsPanel(read, pick, { isEmpty });
  const block = read.data?.classes.data ?? null;
  const facts = useMemo(() => (block ? sizeMirror(block) : null), [block]);
  const rows = facts ? facts.rows.map((row) => ({ id: row.label, sold: row.eventShare ?? 0, bought: row.usdShare ?? 0 })) : [];
  const rowOf = (id: string) => facts?.rows.find((row) => row.label === id);

  return (
    <Panel
      id="perps-liquidations-size-shares"
      title="Events against dollars"
      suffix={windowTitle(read.period, read.scope)}
      emptyLabel="Nothing was liquidated in this window"
      capture={{
        filename: "liquidations-events-against-dollars",
        claim: facts?.large ? `Liquidations of ${formatUsdAxis(LARGE_FROM_USD)} or more were ${smallShare(facts.large.eventShare)} of the events and ${smallShare(facts.large.usdShare)} of the dollars.` : undefined,
      }}
      figures={
        facts &&
        (facts.small || facts.large) && (
          <Figures>
            {facts.small && partFigure(`Under ${formatUsdAxis(SMALL_UNDER_USD)}`, facts.small)}
            {facts.large && partFigure(`${formatUsdAxis(LARGE_FROM_USD)} or more`, facts.large, "sm")}
          </Figures>
        )
      }
      legend={
        <>
          <span className="flex items-center gap-1.5">
            <i aria-hidden className="inline-block h-2.5 w-2.5 rounded-[2px] bg-series-1" />
            Share of events
          </span>
          <span className="flex items-center gap-1.5">
            <i aria-hidden className="inline-block h-2.5 w-2.5 rounded-[2px] bg-series-4" />
            Share of dollars
          </span>
          <span>One scale for both sides</span>
          <span>Share: events / dollars</span>
          {facts && <span>All {formatCount(facts.events)} events of the window</span>}
        </>
      }
      skeletonSize={7}
      reserveHeight={HEIGHT}
      {...state}
    >
      {facts && (
        <ChartFill height={HEIGHT}>
          {(height) => (
            <FlowBars
              caption="Share of the events and of the dollars by size of liquidation"
              rows={rows}
              words={WORDS}
              tones={TONES}
              height={height}
              name={(row) => (
                <span tabIndex={0} className="focus-ring rounded-sm">
                  {row.id}
                </span>
              )}
              end={(row) => both(rowOf(row.id)?.eventShare ?? null, rowOf(row.id)?.usdShare ?? null)}
              tip={(row) => {
                const size = rowOf(row.id);
                if (!size) return null;
                return (
                  <>
                    <TipTitle>{size.label}</TipTitle>
                    <TipLine>
                      <TipFigure label="Events" value={`${formatCount(size.events)} · ${smallShare(size.eventShare)}`} />
                      <TipFigure label="Amount" value={`${formatUsdFigure(size.usd)} · ${smallShare(size.usdShare)}`} />
                    </TipLine>
                  </>
                );
              }}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
