"use client";

import { useMemo } from "react";
import { ArrowKey, DotKey, DotRows, TickKey, type DotLane } from "@/components/socle/charts/DotRows";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatRatio, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsOi } from "@/services/perps";
import { categoryLabel, marketText } from "../../shared/labels";
import { SMALL_LANE, turnover, TURNOVER_FLOOR_USD } from "../charts-model";
import { useOiPanel, type OiRead } from "../useOiPanel";

const pick = (answer: PerpsOi) => answer.markets;
const laneName = (key: string) => (key === SMALL_LANE ? "Small groups" : categoryLabel(key));

/**
 * "Turnover by category": each market's 24h volume over its open interest now, a dot in the line of its category.
 * It says whether positions are sitting or trading, and whether that is a habit of a category or a few markets.
 */
export function TurnoverPanel({ read }: { read: OiRead }) {
  const state = useOiPanel(read, pick);
  const rows = read.data?.markets.data?.rows ?? null;
  const facts = useMemo(() => (rows ? turnover(rows) : null), [rows]);
  const phone = useIsPhone();
  const none = rows !== null && facts === null;
  const lanes = useMemo<DotLane[]>(
    () =>
      facts
        ? facts.lanes.map((lane) => ({
            id: lane.key,
            label: laneName(lane.key),
            sub: formatCount(lane.dots.length),
            points: lane.dots.map((dot) => ({ id: dot.id, value: dot.ratio, tone: "accent" as const, radius: 3.5 })),
            mark: lane.median,
            value: formatRatio(lane.median),
          }))
        : [],
    [facts]
  );
  const byId = useMemo(() => new Map(facts?.lanes.flatMap((lane) => lane.dots).map((dot) => [dot.id, dot]) ?? []), [facts]);
  const floor = formatUsdFigure(TURNOVER_FLOOR_USD);

  return (
    <Panel
      id="perps-oi-turnover"
      title="Turnover by category"
      suffix="24h volume over open interest"
      emptyLabel={`No market with ${floor} of open interest`}
      capture={{
        filename: "open-interest-turnover-by-category",
        claim: facts ? `The middle market with ${floor} or more of open interest traded ${formatRatio(facts.median)} its open interest in 24 hours.` : undefined,
      }}
      figures={
        facts && (
          <Figures>
            <Figure label="Middle market" value={formatRatio(facts.median)} sub="volume over open interest" />
            <Figure size="sm" label="Markets drawn" value={formatCount(facts.drawn)} sub={`${floor} of open interest or more`} />
            <Figure size="sm" label="Above 1x" value={formatCount(facts.lanes.flatMap((lane) => lane.dots).filter((dot) => dot.ratio > 1).length)} sub="traded more than they hold" />
          </Figures>
        )
      }
      legend={
        facts && (
          <>
            <Legend>
              <DotKey tone="accent">One market</DotKey>
              <TickKey>Middle market of the line</TickKey>
              {facts.outside > 0 && <DotKey tone="accent" open>{`${formatCount(facts.outside)} above ${formatRatio(facts.scaleTo)}, held at the edge`}</DotKey>}
              {facts.lanes.some((lane) => lane.median > facts.scaleTo) && <ArrowKey>Middle past the scale</ArrowKey>}
            </Legend>
            <Legend items={[{ label: "Rolling 24h volume over open interest now" }]} />
            {facts.under > 0 && <Legend items={[{ label: `${formatCount(facts.under)} under ${floor} of open interest not drawn` }]} />}
            {facts.merged.length > 0 && <Legend items={[{ label: `Small groups: ${facts.merged.map(categoryLabel).join(", ")}` }]} />}
          </>
        )
      }
      skeleton="block"
      reserveHeight={220}
      {...state}
      status={none ? "empty" : state.status}
    >
      {facts && (
        <DotRows
          lanes={lanes}
          domain={[0, facts.scaleTo]}
          formatTick={(value) => `${value}x`}
          labelWidth={phone ? 108 : 150}
          valueWidth={phone ? 44 : 60}
          valueHead="Middle"
          laneHeight={48}
          label="24 hour volume over open interest of each market, by category"
          describe={(lane, point) => {
            const dot = byId.get(point.id);
            return dot ? `${laneName(lane.id)}, ${marketText(dot.id)}, ${formatRatio(dot.ratio)}` : "";
          }}
          tip={(_, point) => {
            const dot = byId.get(point.id);
            if (!dot) return null;
            return (
              <>
                <TipTitle>
                  {marketText(dot.id)} <span className="font-normal text-text-secondary">{categoryLabel(dot.category)}</span>
                </TipTitle>
                <TipLine>
                  <TipFigure label="Volume / OI" value={formatRatio(dot.ratio)} />
                </TipLine>
                <TipLine>
                  <TipFigure label="Volume 24h" value={formatUsdFigure(dot.volumeUsd)} />
                  <TipFigure label="Open interest" value={formatUsdFigure(dot.oiUsd)} />
                </TipLine>
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
