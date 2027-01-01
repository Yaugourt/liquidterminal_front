"use client";

import { useMemo } from "react";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { HypeBlock, RevenueDaily } from "@/services/hype";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { DotChart, type DotRule } from "../../shared/DotChart";
import { dayYearText, plural, shareText, usdText } from "../../shared/format";
import { Key, type InkId } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { whyNoWildDays, wildDays, type WildDays } from "../trends";

const HEIGHT = 280;
export const THIRDS: ReadonlyArray<{ id: "calm" | "middle" | "wild"; ink: InkId; label: string }> = [
  { id: "calm", ink: "grey", label: "Calmest third of the days" },
  { id: "middle", ink: "indigo", label: "Middle third" },
  { id: "wild", ink: "amber", label: "Wildest third" },
];
const idOf = (view: WildDays, range: number) => (range <= view.calm.to ? "calm" : range >= view.wild.from ? "wild" : "middle");
/** The marks of a scale where equal steps are equal ratios. */
const marks = (from: number, to: number, steps: readonly number[]) => steps.filter((at) => at >= from && at <= to);

export function WildDaysChart({ view, height = HEIGHT }: { view: WildDays; height?: number }) {
  const chart = useMemo(() => {
    const ends = (values: readonly number[]) => ({ from: Math.min(...values) / 1.08, to: Math.max(...values) * 1.08 });
    const [x, y] = [ends(view.dots.map((dot) => dot.range)), ends(view.dots.map((dot) => dot.usd))];
    const inks = Object.fromEntries(THIRDS.map((third) => [third.id, third.ink]));
    return {
      dots: view.dots.map((dot) => ({ id: dot.day, x: dot.range, y: dot.usd, ink: inks[idOf(view, dot.range)] })),
      rules: THIRDS.map(({ id }): DotRule => ({ id, from: [view[id].from, view[id].medianUsd], to: [view[id].to, view[id].medianUsd], look: "median" })),
      x: { ...x, log: true, name: "BTC, highest over lowest price of the day", ticks: marks(x.from, x.to, [0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5]).map((at) => ({ at, text: `${at * 100}%` })) },
      y: { ...y, log: true, name: "Income of the day", ticks: marks(y.from, y.to, [2e5, 5e5, 1e6, 2e6, 5e6, 1e7, 2e7]).map((at) => ({ at, text: formatUsdAxis(at) })) },
    };
  }, [view]);
  return (
    <DotChart
      {...chart}
      height={height}
      label={`Income of the protocol against the range of BTC, one dot per UTC day, ${plural(view.dots.length, "day")}. The heavy lines are the median income of the calmest, middle and wildest third of the days.`}
      describe={(i) => `${dayYearText(view.dots[i].day)}: BTC moved ${shareText(view.dots[i].range)}, income ${usdText(view.dots[i].usd)}`}
      tip={(i) => (
        <>
          <TipTitle>{dayYearText(view.dots[i].day)}</TipTitle>
          <TipLine><TipFigure label="Income" value={usdText(view.dots[i].usd)} /></TipLine>
          <TipLine><TipFigure label="Range of BTC" value={shareText(view.dots[i].range)} /></TipLine>
        </>
      )}
    />
  );
}

/** Do the days BTC swings the most bring in more? One dot a day, and the median income of each third of the days. */
export function WildDaysPanel({ block, state }: { block: HypeBlock<RevenueDaily> | null; state: HypePanelProps }) {
  const data = block?.data;
  const view = useMemo(() => (data ? wildDays(data) : null), [data]);
  return (
    <Panel
      id="revenue-wild-days"
      title="Does Hyperliquid earn more when BTC is wild?"
      {...state}
      status={data && !view ? "empty" : state.status}
      emptyLabel={data && !view ? whyNoWildDays(data) : undefined}
      capture={{ filename: "hype-income-on-wild-days" }}
      figures={
        view && (
          <Figs>
            <Fig lead label="Median day, wildest third" value={usdText(view.wild.medianUsd)} sub={`BTC moved ${shareText(view.wild.from)} or more`} />
            <Fig label="Calmest third" value={usdText(view.calm.medianUsd)} sub={`BTC moved ${shareText(view.calm.to)} or less`} />
            <Fig label="Wildest over calmest" value={`x${(view.wild.medianUsd / view.calm.medianUsd).toFixed(1)}`} sub={`${plural(view.calm.days, "day")} each`} />
          </Figs>
        )
      }
      legend={
        view && (
          <>
            {THIRDS.map((third) => <Key key={third.id} ink={third.ink}>{third.label}</Key>)}
            <Key>{`${plural(view.dots.length, "UTC day")} from ${dayYearText(view.dots[0].day)}; heavy lines: medians`}</Key>
            <Key>Both scales: equal steps are equal ratios. Without the reserve payments</Key>
            {view.notKnown > 0 && <Key>{`${plural(view.notKnown, "day")} without a BTC range: not drawn`}</Key>}
            <ReadNotes block={block} income />
          </>
        )
      }
      skeleton="block"
      reserveHeight={HEIGHT}
    >
      {view && <RowFill height={HEIGHT}>{(height) => <WildDaysChart view={view} height={height} />}</RowFill>}
    </Panel>
  );
}
