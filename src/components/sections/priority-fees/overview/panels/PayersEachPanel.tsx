"use client";

import { useMemo, useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { PfPayers, PriorityFeesOverview } from "@/services/priority-fees";
import { DotChart, type DotRule } from "../../../hype/shared/DotChart";
import { Key } from "../../../hype/shared/ink";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { EvenFill } from "../../shared/Twin";
import { payerDots, PAYERS_TOP, type PayerDots } from "../charts-model";
import { countText, hypeText } from "../model";
import { WINDOW_OPTIONS, type PfRead, type PfWindowKey } from "../read";
import { logTicks } from "./MovesChart";

const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: PfPayers) => payerDots(data.rows) === null;
const amount = (value: number) => (value >= 1e6 ? `${value / 1e6}M` : value >= 1000 ? `${value / 1000}K` : String(value));
/** A mark a power of ten: on two scales of this span the 2 and the 5 would only be noise. */
const powers = (marks: readonly number[]) => marks.filter((mark) => Number.isInteger(Number(Math.log10(mark).toFixed(9))));

/** Where a value stands between two ends of a scale that grows by ratio, 0 to 1. */
const along = (value: number, low: number, high: number) => Math.log(value / low) / Math.log(high / low);

/** One dot a payer: the fills it paid on across, the HYPE it paid on each up. A dashed line joins what costs the same in all. */
export function PayerDotsChart({ payers, height }: { payers: PayerDots; height: number }) {
  const { rows } = payers;
  const drawn = useMemo(() => {
    const [xs, ys] = [logTicks(rows.map((row) => row.fills)), logTicks(rows.map((row) => row.each))];
    const [left, right, low, high] = [xs[0], xs[xs.length - 1], ys[0], ys[ys.length - 1]];
    const x = { from: left, to: right, log: true, ticks: powers(xs).map((at) => ({ at, text: amount(at) })), name: "Fills that paid" };
    const y = { from: low, to: high, log: true, ticks: powers(ys).map((at) => ({ at, text: amount(at) })), name: "HYPE a fill" };
    const totals = [1, 10, 100, 1000, 10_000].filter((total) => total > left * low && total < right * high);
    const rules = totals.flatMap((total): DotRule[] => {
      const [from, to] = [Math.max(left, total / high), Math.min(right, total / low)];
      // A line that only cuts a corner of the drawing has no room for its name.
      if (Math.log(to / from) < Math.log(right / left) / 4) return [];
      // The name goes under the line, at the point from its end where it covers the fewest dots, and never on the axis.
      const covered = (at: number) =>
        rows.filter((row) => {
          const [side, under] = [along(at, left, right) - along(row.fills, left, right), along(total / at, low, high) - along(row.each, low, high)];
          return side > -0.02 && side < 0.18 && under > -0.02 && under < 0.11;
        }).length;
      const named = Array.from({ length: 15 }, (_, step) => from * (to / from) ** (1 - step * 0.05))
        .filter((at) => along(total / at, low, high) > 0.1)
        .reduce((best, at) => (covered(at) < covered(best) ? at : best));
      const point = (at: number): [number, number] => [at, total / at];
      return [
        { id: `${total}-named`, from: point(from), to: point(named), look: "reference", text: `${amount(total)} HYPE`, under: true },
        { id: `${total}-rest`, from: point(named), to: point(to), look: "reference" },
      ];
    });
    // The ten largest are drawn last, over the others.
    const dots = [...rows].reverse().map((row) => ({ id: row.address, x: row.fills, y: row.each, ink: row.rank <= PAYERS_TOP ? ("blue" as const) : ("grey" as const) }));
    return { x, y, rules, dots };
  }, [rows]);
  const at = (index: number) => rows[rows.length - 1 - index];
  return (
    <DotChart
      {...drawn}
      height={height}
      radius={4}
      label="The largest payers: how many fills each paid priority on, and how much HYPE on each. Left and right move from the fewest fills to the most."
      describe={(index) => `Rank ${at(index).rank}, ${truncateAddress(at(index).address)}: ${countText(at(index).fills)} fills, ${hypeText(at(index).each)} HYPE a fill, ${hypeText(at(index).hype)} HYPE in all`}
      tip={(index) => (
        <>
          <TipTitle>{`Rank ${at(index).rank}, ${truncateAddress(at(index).address)}`}</TipTitle>
          <TipLine><TipFigure label="Fills that paid" value={countText(at(index).fills)} /></TipLine>
          <TipLine><TipFigure label="HYPE a fill" value={hypeText(at(index).each)} /></TipLine>
          <TipLine><TipFigure label="In all" value={`${hypeText(at(index).hype)} HYPE`} /></TipLine>
        </>
      )}
    />
  );
}

/** Do the largest payers pay more each time, or only more often? The rows of the ranking, both windows already in the answer. */
export function PayersEachPanel({ read, height }: { read: PfRead; height: number }) {
  const [win, setWin] = useState<PfWindowKey>("24h");
  const pick = (answer: PriorityFeesOverview) => (win === "24h" ? answer.payers24h : answer.payers7d);
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data ? pick(read.data).data : null;
  const payers = useMemo(() => (data ? payerDots(data.rows) : null), [data]);
  return (
    <Panel
      id="pf-payers-each"
      title="Do large payers pay more each time?"
      suffix={win}
      control={<PanelSegment label="Window" options={WINDOW_OPTIONS} value={win} onChange={setWin} />}
      controlWraps
      capture={{ filename: `priority-payers-each-${win}` }}
      figures={
        payers && (
          <Figures>
            <Figure label={`${PAYERS_TOP} largest, HYPE a fill`} value={hypeText(payers.top.each)} sub={`${hypeText(payers.others.each)} for the others`} />
            <Figure label={`${PAYERS_TOP} largest, fills`} size="sm" value={countText(payers.top.fills)} sub={`${countText(payers.others.fills)} for the others`} />
          </Figures>
        )
      }
      legend={
        payers && (
          <>
            <Key ink="blue">{`The ${PAYERS_TOP} addresses that paid most HYPE`}</Key>
            <Key ink="grey">{`Ranks ${PAYERS_TOP + 1} to ${countText(data?.rows.length ?? 0)}`}</Key>
            <Key>Dashed: the same HYPE in all</Key>
            <Key>Figures are medians of addresses, not of people</Key>
            <Key>Both scales grow by ratio</Key>
          </>
        )
      }
      emptyLabel="Too few payers to compare"
      skeleton="block"
      reserveHeight={height}
      {...state}
    >
      {payers && <EvenFill height={height}>{(tall) => <PayerDotsChart payers={payers} height={tall} />}</EvenFill>}
    </Panel>
  );
}
