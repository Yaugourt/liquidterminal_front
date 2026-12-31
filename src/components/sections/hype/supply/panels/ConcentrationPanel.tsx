"use client";

import { useMemo } from "react";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { HypeBlock, SupplyConcentration } from "@/services/hype";
import { Fig, Figs, ReadNotes, Val } from "../../shared/bits";
import { DotChart, type ChartDot } from "../../shared/DotChart";
import { countText, hypeText, plural, shareText } from "../../shared/format";
import { Key, type InkId } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { shareAtRank } from "../model";

const HEIGHT = 260;
export const CURVES: ReadonlyArray<{ id: "all" | "others"; ink: InkId; label: string }> = [
  { id: "all", ink: "white", label: "Every address" },
  { id: "others", ink: "blue", label: "Without HyperEVM, the fund and the non-circulating address" },
];

export function ConcentrationChart({ data, height = HEIGHT }: { data: SupplyConcentration; height?: number }) {
  const drawn = useMemo(() => {
    const ranks = data.all.points.map((point) => point.rank);
    const last = ranks[ranks.length - 1];
    return {
      ranks,
      dots: CURVES.flatMap(({ id, ink }) => data[id].points.map((point): ChartDot => ({ id: `${id}${point.rank}`, x: point.rank, y: point.share, ink }))),
      lines: CURVES.map(({ id, ink }) => ({ id, ink, points: data[id].points.map((point) => [point.rank, point.share] as const) })),
      columns: ranks.map((rank) => ({ id: String(rank), x: rank })),
      x: { from: 1, to: last, log: true, name: "The largest addresses, together", ticks: [1, 10, 100, 1000, 10000].filter((at) => at <= last).map((at) => ({ at, text: countText(at) })) },
      y: { from: 0, to: 1, name: "Share of the HYPE held", ticks: [0, 0.25, 0.5, 0.75, 1].map((at) => ({ at, text: `${at * 100}%` })) },
    };
  }, [data]);
  const { ranks, ...chart } = drawn;
  const at = (id: "all" | "others", i: number) => shareText(shareAtRank(data[id], ranks[i]));
  return (
    <DotChart
      {...chart}
      height={height}
      label="Share of the HYPE held by the largest addresses together, from the first to the ten thousandth, on a scale where each step is ten times more addresses"
      describe={(i) => `The largest ${plural(ranks[i], "address", "addresses")}: ${at("all", i)} of the HYPE held, ${at("others", i)} without the three left out`}
      tip={(i) => (
        <>
          <TipTitle>{ranks[i] === 1 ? "The largest address" : `The ${countText(ranks[i])} largest`}</TipTitle>
          <TipLine><TipFigure label="Every address" value={at("all", i)} /></TipLine>
          <TipLine><TipFigure label="Without the three left out" value={at("others", i)} /></TipLine>
        </>
      )}
    />
  );
}

/** What the largest addresses hold together, with and without the ones that are not holders like the others. */
export function ConcentrationPanel({ block, state }: { block: HypeBlock<SupplyConcentration> | null; state: HypePanelProps }) {
  const data = block?.data;
  return (
    <Panel
      id="supply-concentration"
      title="How much do the largest addresses hold?"
      suffix="spot plus staked"
      {...state}
      capture={{ filename: "hype-concentration" }}
      figures={
        data ? (
          <Figs>
            <Fig lead label="The 10 largest" value={<Val text={shareText(shareAtRank(data.others, 10))} reason="Not read" />} sub={`${shareText(shareAtRank(data.all, 10))} with the three special addresses`} />
            <Fig label="The 100 largest" value={<Val text={shareText(shareAtRank(data.others, 100))} reason="Not read" />} sub={`${shareText(shareAtRank(data.all, 100))} with them`} />
            <Fig label="The 1,000 largest" value={<Val text={shareText(shareAtRank(data.others, 1000))} reason="Not read" />} sub={`${shareText(shareAtRank(data.all, 1000))} with them`} />
          </Figs>
        ) : null
      }
      legend={
        data ? (
          <>
            {CURVES.map((curve) => <Key key={curve.id} ink={curve.ink}>{curve.label}</Key>)}
            <Key>{`${hypeText(data.all.hype)} HYPE at ${countText(data.all.holders)} addresses, from a public block explorer. One person can hold several`}</Key>
            <ReadNotes block={block} />
          </>
        ) : undefined
      }
      skeleton="block"
      reserveHeight={HEIGHT}
    >
      {data && <RowFill height={HEIGHT}>{(height) => <ConcentrationChart data={data} height={height} />}</RowFill>}
    </Panel>
  );
}
