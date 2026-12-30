"use client";

import { Fragment, useState, type ReactNode } from "react";
import type { DoorTarget } from "@/components/socle/DoorLink";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill, ChartPart, TablePart } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { DailyHistory } from "@/services/stable";
import { Fig, Figs, ReadNotes, Val } from "../bits";
import { changeText, countText, DAY_MS, dayMs, dayYearText, eventDayText, plural, signedCountText, signedUsdText, stampText, usdText, WINDOW_OPTIONS, WINDOW_WORDS, type LongWindow } from "../format";
import { sliceHistory } from "../history";
import { Key, type InkId } from "../ink";
import type { PanelOf } from "../panel";
import { SeriesChart } from "../SeriesChart";

/** One series of the panel: what the switch calls it and what it counts. */
export interface HistoryChoice {
  id: string;
  label: string;
  history: DailyHistory | null;
  ink?: InkId;
}

interface HistoryPanelProps extends Omit<PanelOf<unknown>, "block"> {
  block: PanelOf<unknown>["block"];
  id: string;
  title: string;
  suffix?: string;
  choices: readonly HistoryChoice[];
  start: string;
  startWindow: LongWindow;
  kind: "line" | "bars";
  /** What a value is: dollars, or a number of addresses. */
  unit: "usd" | "count";
  /** "USDC held on spot": the measure, in the legend and the tips. */
  measure: (choice: HistoryChoice) => string;
  door?: DoorTarget;
  height?: number;
  legend?: ReactNode;
  /** The same series as a table, under the chart (a `mixed` panel): its windows, one row each. */
  table?: (choice: HistoryChoice) => ReactNode;
}

/**
 * A daily series the API keeps, by stablecoin and by window. The peak is the highest DAY of the window, at every width; a day
 * without a reading is hatched and counted; the last value carries its own time.
 */
export function HistoryPanel({ block, state, id, title, suffix = "by UTC day", choices, start, startWindow, kind, unit, measure, door, height = 260, legend, table }: HistoryPanelProps) {
  const [picked, setPicked] = useState(start);
  const [window, setWindow] = useState<LongWindow>(startWindow);
  const choice = choices.find((one) => one.id === picked) ?? choices[0];
  const history = choice?.history ?? null;
  const figures = history?.windows[window] ?? null;
  const slice = history ? sliceHistory(history, window) : null;
  const text = unit === "usd" ? usdText : countText;
  const signed = unit === "usd" ? signedUsdText : (n: number) => signedCountText(n);
  const readAt = block?.readAt ?? null;
  // Without a table the panel is a chart, shown or not by the board.
  const Chart = table ? ChartPart : Fragment;
  return (
    <Panel
      id={id}
      title={title}
      suffix={suffix}
      {...state}
      status={block?.data && !slice ? "empty" : state.status}
      emptyLabel="Fewer than two readings in this window"
      control={
        <>
          {choices.length > 1 && <PanelSegment label="Stablecoin" options={choices.map((one) => ({ value: one.id, label: one.label }))} value={choice.id} onChange={setPicked} />}
          <PanelSegment label="Window" options={WINDOW_OPTIONS} value={window} onChange={setWindow} />
        </>
      }
      controlWraps
      reserveHeight={height}
      figures={
        history &&
        figures &&
        slice && (
          <Figs>
            <Fig lead label="Last reading" value={text(figures.to.value)} sub={stampText(history.lastAt)} />
            <Fig label={`Change, ${window === "all" ? "all" : WINDOW_WORDS[window]}`} value={<Val text={changeText(figures.changeShare)} reason="The first reading was zero" />} sub={`${signed(figures.change)} since ${eventDayText(dayMs(figures.from.day), readAt)}`} />
            <Fig label="Peak day" value={text(figures.peak.value)} sub={dayYearText(dayMs(figures.peak.day))} />
            {figures.fromPeakShare < 0 && <Fig label="From the peak" value={changeText(figures.fromPeakShare)} sub="last reading against it" />}
          </Figs>
        )
      }
      legend={
        figures &&
        history && (
          <>
            <Key ink={choice.ink ?? "white"}>{measure(choice)}</Key>
            {figures.daysWithoutReading > 0 && <Key ink="dim" fill="gap">{`${plural(figures.daysWithoutReading, "day")} not read`}</Key>}
            <Key>{`Series since ${dayYearText(dayMs(history.from))}`}</Key>
            {legend}
            <ReadNotes block={block} />
          </>
        )
      }
      door={door}
    >
      {slice && figures && (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4">
          <Chart>
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              <ChartFill height={height}>
                {(tall) => (
              <SeriesChart
                key={`${choice.id}${window}`}
                from={slice.from}
                step={DAY_MS}
                values={slice.values}
                kind={kind}
                ink={choice.ink}
                sign={unit === "usd" ? "$" : ""}
                height={tall}
                label={`${measure(choice)}, ${WINDOW_WORDS[window]}`}
                mark={slice.peakIndex === null ? undefined : { index: slice.peakIndex, text: text(figures.peak.value) }}
                tip={(index) => {
                  const value = slice.values[index];
                  return (
                    <>
                      <TipTitle>{dayYearText(slice.from + index * DAY_MS)}</TipTitle>
                      <TipLine>{value === null ? "No reading that day" : <TipFigure label={measure(choice)} value={unit === "usd" ? `$${countText(value)}` : countText(value)} />}</TipLine>
                    </>
                  );
                }}
              />
                )}
              </ChartFill>
            </div>
          </Chart>
          {table && (
            <TablePart>
              <div className="min-w-0">{table(choice)}</div>
            </TablePart>
          )}
        </div>
      )}
    </Panel>
  );
}
