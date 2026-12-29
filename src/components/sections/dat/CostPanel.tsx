"use client";

import { Panel } from "@/components/socle/Panel";
import type { PanelStatus } from "@/components/socle/panel-state";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { DatOverview } from "@/services/dat";
import { Fig, Figs } from "../hype/shared/bits";
import { Key, type InkId } from "../hype/shared/ink";
import { LinesChart } from "../hype/shared/LinesChart";
import { closeOverCost, costChart, type CostChart } from "./costs";
import { costEachText, dayText, priceText, shareText } from "./format";

/** One colour a company, in the order of the holdings; the price is the white line. */
const INKS: readonly InkId[] = ["blue", "violet", "amber", "indigo"];

/** "15.7% above": the last close against a cost. */
export function againstText(fraction: number): string {
  return fraction === 0 ? "at the cost" : `${shareText(Math.abs(fraction))} ${fraction > 0 ? "above" : "below"}`;
}

export function CostLines({ chart, height }: { chart: CostChart; height: number }) {
  const lastClose = chart.closes[chart.closes.length - 1];
  const costs = (i: number) => chart.lines.flatMap(({ company, stated, values }) => {
    const value = values[i];
    const from = stated.findLast((one) => one.asOf <= chart.days[i]);
    return value === null || !from ? [] : [{ ticker: company.ticker, value, asOf: from.asOf }];
  });
  return (
    <LinesChart
      days={chart.days}
      series={[
        { id: "close", ink: "white", values: chart.closes },
        ...chart.lines.map(({ company, stated, values, dots }, i) => ({ id: company.id, ink: INKS[i % INKS.length], values, dots, step: true, end: { text: company.ticker, under: stated[stated.length - 1].perHypeUsd < lastClose } })),
      ]}
      label={`Daily close of HYPE and the cost each company states, ${dayText(chart.days[0])} to ${dayText(chart.days[chart.days.length - 1])}`}
      axisText={(value) => `$${value}`}
      height={height}
      describe={(i) => [`${dayText(chart.days[i])}: close ${priceText(chart.closes[i])}`, ...costs(i).map((one) => `${one.ticker} cost ${costEachText(one.value)}, as of ${dayText(one.asOf)}`)].join("; ")}
      tip={(i) => (
        <>
          <TipTitle>{dayText(chart.days[i])}</TipTitle>
          <TipLine><TipFigure label="Close of HYPE" value={priceText(chart.closes[i])} /></TipLine>
          {costs(i).map((one) => (
            <TipLine key={one.ticker}><TipFigure label={`${one.ticker}, as of ${dayText(one.asOf)}`} value={costEachText(one.value)} /></TipLine>
          ))}
        </>
      )}
    />
  );
}

/** What the lines leave out, in words: the same on the Screen and in the Report. */
export function costGaps(chart: CostChart): string[] {
  return [
    ...chart.without.map(({ ticker }) => `${ticker} publishes no cost`),
    ...chart.totalOnly.map(({ ticker, asOf }) => `${ticker} gives a total only as of ${dayText(asOf)}: not drawn`),
  ];
}

/** Are the treasuries above their cost? The closes of HYPE and the cost each company states, from its as-of day on. */
export function CostPanel({ data, status, onRetry }: { data: DatOverview | null; status: PanelStatus; onRetry: () => void }) {
  const chart = data ? costChart(data) : null;
  const closes = data?.closes;
  return (
    <Panel
      id="dat-cost"
      title="Price and stated cost"
      suffix="HYPE/USDC, daily close"
      source={["liquidterminal", "hyperliquid"]}
      status={status === "ready" && closes?.status === "stale" ? "partial" : status}
      readAt={closes?.readAt ?? null}
      onRetry={onRetry}
      capture={{ filename: "dat-price-and-cost" }}
      figures={
        chart && (
          <Figs>
            {chart.lines.map((line, i) => (
              <Fig key={line.company.id} lead={i === 0} label={`Close against the cost of ${line.company.ticker}`} value={againstText(closeOverCost(chart, line))} sub={`${costEachText(line.stated[line.stated.length - 1].perHypeUsd)} as of ${dayText(line.stated[line.stated.length - 1].asOf)}`} />
            ))}
            <Fig label="Last close" value={priceText(chart.closes[chart.closes.length - 1])} sub={dayText(chart.days[chart.days.length - 1])} />
          </Figs>
        )
      }
      legend={
        chart && (
          <>
            <Key ink="white">Close of HYPE</Key>
            {chart.lines.map((line, i) => <Key key={line.company.id} ink={INKS[i % INKS.length]}>{`Cost stated by ${line.company.ticker}`}</Key>)}
            <Key>Dot: the day a cost is stated for. It is held until the next one, and not known in between</Key>
            {costGaps(chart).map((text) => <Key key={text}>{text}</Key>)}
            <Key>The scale does not start at zero</Key>
            {closes?.status === "stale" && <Key>{`The closes stop on ${dayText(chart.days[chart.days.length - 1])}`}</Key>}
          </>
        )
      }
      skeleton="block"
      reserveHeight={280}
    >
      {chart && <CostLines chart={chart} height={280} />}
    </Panel>
  );
}
