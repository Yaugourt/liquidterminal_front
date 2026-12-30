"use client";

import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { Bars } from "@/components/socle/charts/Bars";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { HlpComposition, LedgerWindows, ValueHistory } from "@/services/vaults";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { Fig, Figs, ReadNotes } from "../shared/bits";
import { countText, dayText, dayYearText, plural, pointText, signedUsdText, usdAxis, usdText } from "../shared/format";
import { Key } from "../shared/ink";
import type { PanelOf } from "../shared/panel";
import { BarsFill, ZeroBars } from "../shared/SideBars";
import { TimeChart } from "../shared/TimeChart";
import { fallsOf, leaversOf, partGains, type Falls } from "./money";

const HEIGHT = 280;

/** Is HLP big because it earns, or because people deposit: its value and all it gained, on one scale of dollars. */
export function ValueGainPanel({ block, state }: PanelOf<ValueHistory>) {
  const points = block?.data?.series.allTime ?? [];
  const last = points[points.length - 1];
  const drawn = points.length > 1;
  return (
    <Panel
      id="hlp-value-gain"
      title="Does HLP grow by earning, or by deposits?"
      suffix="since creation"
      {...state}
      status={block?.data && !drawn ? "empty" : state.status}
      emptyLabel="Fewer than two points"
      skeleton="block"
      reserveHeight={HEIGHT}
      figures={
        drawn && (
          <Figs>
            <Fig lead label="Value" value={usdText(last[1])} />
            <Fig label="Gained since creation" value={signedUsdText(last[2])} sub={`from ${dayYearText(points[0][0])}`} />
            <Fig label="Value less gain" value={signedUsdText(last[1] - last[2])} sub={last[1] < last[2] ? "more was taken out than put in" : "more was put in than taken out"} />
          </Figs>
        )
      }
      legend={
        drawn && (
          <>
            <Key ink="blue">Value</Key>
            <Key ink="amber">All it gained, added up (dotted)</Key>
            <Key>Between the two: deposits less withdrawals</Key>
            <Key>{`${countText(points.length)} points, days apart: a short move is not seen`}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {drawn && (
        <ChartFill height={HEIGHT}>
          {(height) => (
            <TimeChart
              points={points.map((point) => [point[0], point[1]] as const)}
              other={{ values: points.map((point) => point[2]), ink: "amber" }}
              ink="blue"
              label="Value of HLP and all it gained, since creation"
              height={height}
              zero
              tip={(index) => (
                <>
                  <TipTitle>{pointText(points[index][0], block?.readAt ?? null)}</TipTitle>
                  <TipLine>
                    <TipFigure label="Value" value={usdText(points[index][1])} />
                    <TipFigure label="Gained so far" value={signedUsdText(points[index][2])} />
                    <TipFigure label="Value less gain" value={signedUsdText(points[index][1] - points[index][2])} />
                  </TipLine>
                </>
              )}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}

/** The largest fall and where it stands now. */
export function FallFigures({ falls }: { falls: Falls }) {
  return (
    <Figs>
      <Fig lead label="Largest fall" value={signedUsdText(falls.worst.usd)} sub={falls.worst.usd < 0 ? `${dayYearText(falls.worst.peakAt)} to ${dayYearText(falls.worst.at)}` : "the points show none"} />
      <Fig label="Now" value={falls.nowUsd === 0 ? "At its best" : signedUsdText(falls.nowUsd)} sub={falls.nowUsd === 0 ? undefined : "under its best"} />
    </Figs>
  );
}

/** How far apart the points of the falls are. */
export const FallNote = ({ falls }: { falls: Falls }) => <Key>{`Points up to ${Math.round(falls.gapDays)} days apart: a shorter, deeper fall can be missing`}</Key>;

/** How far HLP fell from its best: the distance of the cumulative gain from its highest point. */
export function FallPanel({ block, state }: PanelOf<ValueHistory>) {
  const falls = block?.data ? fallsOf(block.data) : null;
  return (
    <Panel
      id="hlp-falls"
      title="How far did HLP fall from its best?"
      suffix="since creation"
      {...state}
      status={block?.data && !falls ? "empty" : state.status}
      emptyLabel="Fewer than two points"
      skeleton="block"
      reserveHeight={HEIGHT}
      figures={
        falls && <FallFigures falls={falls} />
      }
      legend={
        falls && (
          <>
            <Key ink="loss">Gain under its highest point, deposits left out</Key>
            <FallNote falls={falls} />
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {falls && (
        <ChartFill height={HEIGHT}>
          {(height) => (
            <TimeChart
              points={falls.curve}
              ink="loss"
              label="Gain of HLP under its highest point, in dollars"
              height={height}
              zero
              tip={(index) => (
                <>
                  <TipTitle>{pointText(falls.curve[index][0], block?.readAt ?? null)}</TipTitle>
                  <TipLine>
                    <TipFigure label="Under its best" value={signedUsdText(falls.curve[index][1])} />
                  </TipLine>
                </>
              )}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}

/** What the next two panels say with nothing to draw; the page then gives their place to the neighbour. */
export const NO_PART_GAINS = "The gain of the parts is not read";
export const NO_LEAVERS = "No withdrawal over 30 days";

/** Which part of HLP earned over 30 days: its own account and each inner vault, from one zero. */
export function PartGainsPanel({ block, state, hlpGainUsd }: PanelOf<HlpComposition> & { hlpGainUsd: number | null }) {
  const gains = block?.data ? partGains(block.data) : null;
  return (
    <Panel
      id="hlp-part-gains"
      title="Which part of HLP earned?"
      suffix="30 days"
      {...state}
      status={block?.data && !gains ? "empty" : state.status}
      emptyLabel={NO_PART_GAINS}
      skeletonSize={8}
      figures={
        gains && (
          <Figs>
            {hlpGainUsd !== null && <Fig lead label="Gain of HLP" value={signedUsdText(hlpGainUsd)} sub="deposits left out" />}
            {gains.sumUsd !== null && <Fig label="The parts added up" value={signedUsdText(gains.sumUsd)} sub="read minutes apart" />}
            <Fig label="Parts that gained" value={`${countText(gains.up)} of ${countText(gains.rows.length)}`} />
          </Figs>
        )
      }
      legend={
        gains && (
          <>
            <Key ink="blue">Gained</Key>
            <Key ink="loss">Lost</Key>
            <Key>30 days only: since creation the parts do not add up to HLP</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {gains && (
        <BarsFill rows={gains.rows.length} height={HEIGHT}>
          {(height) => (
            <ZeroBars
              height={height}
              caption="Gain of each part of HLP over 30 days"
              head={{ name: "Part", value: "Gain, 30d" }}
              rows={gains.rows.map((row) => ({
                id: row.address,
                name: <span className="truncate">{row.name}</span>,
                value: row.gain30dUsd,
                text: row.gain30dUsd === null ? <NoData reason="Not read" /> : signedUsdText(row.gain30dUsd),
                ink: (row.gain30dUsd ?? 0) < 0 ? "loss" : "blue",
              }))}
            />
          )}
        </BarsFill>
      )}
    </Panel>
  );
}

/** Many people leaving, or a few large ones: the number of withdrawals a day over their average size. Two units, so two strips. */
export function LeaversPanel({ block, state, windows }: PanelOf<unknown> & { windows: LedgerWindows | null }) {
  const leavers = leaversOf(windows?.month ?? null);
  const days = leavers?.days ?? [];
  const edge = (index: number) => index === 0 || index === days.length - 1;
  const most = Math.max(0, ...days.map((day) => day.averageUsd ?? 0));
  // One width for the scales of both strips, so that a day stands under itself.
  const axis = (text: string) => text.padStart(5, "\u2007");
  const dollars = usdAxis([0, most / 3]);
  const tip = (index: number) => (
    <>
      <TipTitle>{`${dayText(days[index].at)}${edge(index) ? ", in part" : ""}`}</TipTitle>
      <TipLine>
        <TipFigure label="Withdrawals" value={countText(days[index].count)} />
        <TipFigure label="Average" value={days[index].averageUsd === null ? "none" : usdText(days[index].averageUsd)} />
      </TipLine>
    </>
  );
  return (
    <Panel
      id="hlp-leavers"
      title="Many leaving, or a few large ones?"
      suffix="withdrawals, 30 days"
      {...state}
      status={windows && !leavers ? "empty" : state.status}
      emptyLabel={NO_LEAVERS}
      skeleton="block"
      reserveHeight={HEIGHT}
      figures={
        leavers && (
          <Figs>
            <Fig lead label="Withdrawals" value={countText(leavers.count)} sub={`${countText(Math.round(leavers.medianCount))} on the middle day`} />
            <Fig label="Average size" value={usdText(leavers.averageUsd)} />
            <Fig label="Busiest day" value={dayText(leavers.busiest.at)} sub={`${plural(leavers.busiest.count, "withdrawal")}, ${usdText(leavers.busiest.averageUsd)} on average`} />
          </Figs>
        )
      }
      legend={
        leavers && (
          <>
            <Key>Withdrawals, not people: one address can withdraw several times</Key>
            <Key>UTC days, the first and the last in part</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {leavers && (
        <ChartFill height={HEIGHT}>
          {(height) => {
            const strip = Math.floor((height - 48) / 2);
            return (
              <div className="min-w-0">
                <h3 className="mb-1 h-4 text-[12px] font-normal leading-4 text-text-secondary">Withdrawals a day</h3>
                <Bars height={strip} whole minEvery={7} from="end" label="Number of withdrawals from HLP by day" bars={days.map((day, i) => ({ key: String(day.at), value: day.count, partial: edge(i) }))} axisText={(value) => axis(countText(value))} slotText={(i) => dayText(days[i].at)} tip={tip} />
                <h3 className="mb-1 mt-2 h-4 text-[12px] font-normal leading-4 text-text-secondary">Average size</h3>
                <Bars height={strip} minEvery={7} from="end" label="Average size of a withdrawal from HLP by day" bars={days.map((day, i) => ({ key: String(day.at), value: day.averageUsd ?? 0, partial: edge(i), parts: [{ value: day.averageUsd ?? 0, className: "fill-series-2" }] }))} axisText={(value) => axis(dollars(value))} slotText={(i) => dayText(days[i].at)} tip={tip} />
              </div>
            );
          }}
        </ChartFill>
      )}
    </Panel>
  );
}
