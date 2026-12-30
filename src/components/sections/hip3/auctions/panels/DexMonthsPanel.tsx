"use client";

import { useMemo } from "react";
import { DotKey, DotRows, type DotLane } from "@/components/socle/charts/DotRows";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { unavailableBlock, type Hip3Auctions, type Hip3RegistrationsByMonth } from "@/services/hip3";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { hip3Door } from "../../shared/doors";
import { MIN_MONTHS, monthName, monthTick } from "../../shared/months";
import { dexTimeline, type DexLane, type DexTimeline } from "../charts-model";
import type { Hip3AuctionsRead } from "../read";

const pick = (answer: Hip3Auctions) => answer.registrationsByMonth ?? unavailableBlock<Hip3RegistrationsByMonth>("NOT_SERVED");
const EXPECTED = ["liquidterminal"] as const;
/** The scale of the drawing (20 px above the lanes, 24 under) and the least a lane takes. */
const FRAME = 44;
const LANE = 30;
const UNNAMED = "No DEX named";

const laneName = (lane: DexLane) => (lane.others.length > 0 ? "Others" : (lane.dex ?? UNNAMED));
const marketsText = (count: number) => `${formatCount(count)} ${count === 1 ? "market" : "markets"}`;

function Dots({ view, height }: { view: DexTimeline; height: number }) {
  const phone = useIsPhone();
  const inPart = useMemo(() => new Set([...(view.running === null ? [] : [view.running]), ...(view.firstPartial ? [0] : [])]), [view]);
  const lanes = useMemo<DotLane[]>(
    () =>
      view.lanes.map((lane) => ({
        id: laneName(lane),
        label: laneName(lane),
        points: lane.counts.flatMap((count, month) =>
          // The area of a dot is the count of its month; a phone has no room for large ones.
          count > 0 ? [{ id: String(month), value: month, tone: inPart.has(month) ? ("quiet" as const) : ("accent" as const), radius: (phone ? 2 : 3) + (phone ? 4 : 9) * Math.sqrt(count / view.most) }] : []
        ),
        mark: null,
        value: formatCount(lane.total),
      })),
    [view, inPart, phone]
  );
  const byName = new Map(view.lanes.map((lane) => [laneName(lane), lane]));
  return (
    <DotRows
      lanes={lanes}
      domain={[-0.5, view.months.length - 0.5]}
      // A half row has no room for a word under every mark: one in four months keeps it.
      formatTick={(value) => (view.months[value] && (phone || value % 4 === 0) ? monthTick(view.months[value]) : "")}
      labelWidth={phone ? 64 : 84}
      valueWidth={40}
      valueHead="Total"
      laneHeight={Math.max(LANE, Math.floor((height - FRAME) / view.lanes.length))}
      label="Markets registered by each DEX in each month, a dot a month, its area the count"
      describe={(lane, point) => `${lane.label}, ${monthName(view.months[point.value])}: ${marketsText(byName.get(lane.id)?.counts[point.value] ?? 0)}`}
      tip={(lane, point) => {
        const own = byName.get(lane.id);
        if (!own) return null;
        return (
          <>
            <TipTitle>{`${lane.label}, ${monthName(view.months[point.value])}${point.value === view.running ? ", under way" : ""}`}</TipTitle>
            <TipLine>
              <TipFigure label="Registered" value={formatCount(own.counts[point.value])} />
              <TipFigure label="All months" value={formatCount(own.total)} />
            </TipLine>
            {own.others.length > 0 && <TipLine>{own.others.map((dex) => dex ?? UNNAMED).join(", ")}</TipLine>}
          </>
        );
      }}
    />
  );
}

/**
 * Who registers markets, and is it still doing so? A lane a DEX, a dot a month in which it registered. All time: the
 * window of the page does not apply, as for the attempts by month, whose block this is.
 */
export function DexMonthsPanel({ read }: { read: Hip3AuctionsRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.registrationsByMonth;
  const data = block?.data ?? null;
  const readAt = block?.readAt ?? null;
  const view = useMemo(() => (data ? dexTimeline(data, readAt) : null), [data, readAt]);
  if (!view) return null;

  const drawn = view.months.length >= MIN_MONTHS;
  const month = view.lastFull === null ? null : monthName(view.months[view.lastFull]);
  const names = view.inLastFull.map((dex) => dex ?? UNNAMED);
  const others = view.lanes.find((lane) => lane.others.length > 0);
  const height = FRAME + LANE * view.lanes.length;

  return (
    <Panel
      id="hip3-registrations-by-dex-month"
      title="DEX registrations by month"
      suffix="all time, UTC"
      capture={{ filename: "hip3-registrations-by-dex-and-month", claim: month ? `${formatCount(view.dexes)} DEXs have registered markets on HIP-3; ${formatCount(names.length)} of them did in ${month}.` : undefined }}
      figures={
        <Figures>
          <Figure label="DEXs that registered" value={formatCount(view.dexes)} sub={`since ${monthName(view.months[0])}`} />
          {month && <Figure size="sm" label="In the last full month" value={formatCount(names.length)} sub={names.length > 0 ? `${month}: ${names.slice(0, 3).join(", ")}${names.length > 3 ? "…" : ""}` : month} />}
        </Figures>
      }
      legend={
        <>
          {drawn && <DotKey tone="accent">A month with a registration, area by count</DotKey>}
          {drawn && (view.running !== null || view.firstPartial) && <DotKey tone="quiet">Month read in part</DotKey>}
          <Legend
            items={[
              ...(others ? [{ label: `Others: ${others.others.map((dex) => dex ?? UNNAMED).join(", ")}` }] : []),
              ...(drawn ? [] : [{ label: `The months are drawn from ${MIN_MONTHS}` }]),
            ]}
          />
        </>
      }
      door={hip3Door("DEXs")}
      skeleton="block"
      reserveHeight={drawn ? height : 48}
      {...state}
    >
      {drawn && (
        <div className="flex min-h-0 flex-1 flex-col">
          <ChartFill height={height}>{(room) => <Dots view={view} height={room} />}</ChartFill>
        </div>
      )}
    </Panel>
  );
}
