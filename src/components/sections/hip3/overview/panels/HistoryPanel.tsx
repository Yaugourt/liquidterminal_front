"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { StatusLine } from "../../../perpetuals/shared/checkup/StatusLine";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { useHistoryRead } from "../historyRead";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import type { ReadState } from "../../../perpetuals/shared/read";
import type { Block, Hip3HistoryData, Hip3HistoryRange } from "@/services/hip3";
import { DexStackedBars } from "../../shared/DexStackedBars";
import { DexSwatch } from "../../shared/DexSwatch";
import { hip3Door } from "../../shared/doors";
import { changeText, dateText } from "../../shared/labels";
import { DEFAULT_HISTORY_WINDOW, HISTORY_ROUTINE, HISTORY_WINDOWS, historyFigures, historyWords, historyView, paletteFor, recordedSince, settle, windowWords, type HistoryMeasure, type HistoryWindow } from "../model";

/** What the panel reads: an answer with a `history` block (the overview for 30 days, `/hip3/history` for the others). */
type HistoryRead = ReadState<{ history: Block<Hip3HistoryData> }>;

const pick = (answer: { history: Block<Hip3HistoryData> }) => settle(answer.history, HISTORY_ROUTINE);
const EXPECTED = ["liquidterminal"] as const;

const MEASURES: ReadonlyArray<{ value: HistoryMeasure; label: string }> = [
  { value: "volume", label: "Volume" },
  { value: "oi", label: "Open interest" },
];
const WINDOW_OPTIONS = HISTORY_WINDOWS.map((window) => ({ value: window.value, label: window.label }));

/**
 * The daily volume (or open interest) of every DEX over a window, one stacked bar a day. The overview carries the 30
 * days; the 7 and 90 day windows are read from `/hip3/history` only when a visitor picks them (no timer: the table
 * behind it is written once a day). The day in progress is a lighter bar and is left out of every figure.
 */
export function HistoryPanel({ overview, order }: { overview: HistoryRead; order: readonly string[] }) {
  const [range, setRange] = useState<HistoryWindow>(DEFAULT_HISTORY_WINDOW);
  const [measure, setMeasure] = useState<HistoryMeasure>("volume");
  const control = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <PanelSegment label="Series" options={MEASURES} value={measure} onChange={setMeasure} />
      <PanelSegment label="Window" options={WINDOW_OPTIONS} value={range} onChange={setRange} />
    </div>
  );
  return range === DEFAULT_HISTORY_WINDOW ? <HistoryBody read={overview} range={range} measure={measure} order={order} control={control} /> : <OtherWindow range={range} measure={measure} order={order} control={control} />;
}

/** A window other than the overview's: read on demand, once, when it is picked. */
function OtherWindow({ range, measure, order, control }: { range: Hip3HistoryRange; measure: HistoryMeasure; order: readonly string[]; control: ReactNode }) {
  const read = useHistoryRead(range);
  return <HistoryBody read={read} range={range} measure={measure} order={order} control={control} />;
}

const usdOrDash = (value: number | null | undefined, reason: string) => (value === null || value === undefined ? <NoData reason={reason} /> : formatUsdFigure(value));

function HistoryBody({ read, range, measure, order, control }: { read: HistoryRead; range: Hip3HistoryRange; measure: HistoryMeasure; order: readonly string[]; control: ReactNode }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const data = read.data?.history.data ?? null;
  const palette = useMemo(() => paletteFor(order, data), [order, data]);
  const view = useMemo(() => (data ? historyView(data, palette, measure) : null), [data, palette, measure]);
  const words = windowWords(range);
  const since = data ? recordedSince(data) : null;
  const title = measure === "volume" ? "Volume by DEX" : "Open interest by DEX";

  const fig = data ? historyFigures(data, measure) : null;
  const figures = fig && (
    <Figures>
      <Figure label="Last full day" value={usdOrDash(fig.last?.value, "No full day is recorded in this window")} sub={fig.last ? `${dateText(fig.last.day)}, UTC day` : undefined} />
      {measure === "volume" && (
        <Figure
          label={`${words.replace(" days", "-day")} total`}
          size="sm"
          value={usdOrDash(fig.totalUsd, "No full day is recorded in this window")}
          sub={fig.dailyMeanUsd === null ? undefined : fig.daysPresent < fig.daysInRange ? `${fig.daysPresent} of ${fig.daysInRange} days` : `${formatUsdFigure(fig.dailyMeanUsd)} a day`}
        />
      )}
      <Figure label="Peak day" size="sm" value={usdOrDash(fig.peak?.value, "No full day is recorded in this window")} sub={fig.peak ? dateText(fig.peak.day) : undefined} />
      {measure === "volume" && <Figure label="Last 7 days" size="sm" value={fig.last7VsPrev7 === null ? <NoData reason="It needs 14 recorded days: the last 7 and the 7 before" /> : changeText(fig.last7VsPrev7)} sub="against the 7 before" />}
    </Figures>
  );

  const claim = fig && measure === "volume" && fig.totalUsd !== null ? `HIP-3 DEXs traded ${formatUsdFigure(fig.totalUsd)} in ${words}${fig.last7VsPrev7 !== null ? `, the last 7 days ${changeText(fig.last7VsPrev7)} on the 7 before` : ""}.` : undefined;

  // A window the back could not read is ONE line that keeps the window switch, so the visitor can go back to another one.
  const failure = read.data ? historyWords(read.data.history) : null;
  if (failure) {
    return (
      <StatusLine title={failure.title} control={control} action={failure.retry ? { label: "Retry", onClick: read.refetch } : undefined}>
        {failure.text}
      </StatusLine>
    );
  }

  return (
    <Panel
      id="hip3-history"
      title={title}
      suffix={words}
      control={control}
      controlWraps
      capture={{ filename: "hip3-volume-by-dex", claim }}
      figures={figures}
      legend={
        data && view ? (
          <>
            {view.legend.map((item) => (
              <span key={item.key} className="flex items-center gap-1.5 whitespace-nowrap">
                <DexSwatch className={item.swatch} />
                {item.label}
              </span>
            ))}
            {since !== null && <Legend items={[{ label: `Recorded since ${dateText(since)}` }]} />}
            {data.coverage.missingDays > 0 && <Legend items={[{ label: `${data.coverage.missingDays} ${data.coverage.missingDays === 1 ? "day" : "days"} missing` }]} />}
          </>
        ) : undefined
      }
      door={hip3Door("DEXs")}
      skeleton="block"
      emptyLabel="Nothing recorded in this window"
      reserveHeight={260}
      {...state}
    >
      {data && view && (
        <DexStackedBars
          days={view.days}
          stacks={view.stacks}
          runningIndex={view.running}
          label={`${measure === "volume" ? "Daily volume" : "Open interest at the end of each day"} of the HIP-3 DEXs, by DEX, over ${words}`}
          tip={(index) => {
            const day = view.days[index];
            const entries = view.stacks.map((stack) => ({ stack, value: stack.values[index] })).filter((entry) => entry.value !== null && entry.value > 0);
            const total = entries.reduce((sum, entry) => sum + (entry.value as number), 0);
            const label = (key: string) => view.legend.find((item) => item.key === key);
            return (
              <>
                <TipTitle>{dateText(day)}, UTC day</TipTitle>
                {entries.length === 0 ? (
                  <TipLine>Not recorded</TipLine>
                ) : (
                  <>
                    <TipLine>
                      {[...entries].reverse().map((entry) => (
                        <TipFigure key={entry.stack.key} label={label(entry.stack.key)?.label ?? entry.stack.key} value={formatUsdFigure(entry.value)} />
                      ))}
                    </TipLine>
                    <TipLine>
                      <TipFigure label="Total" value={formatUsdFigure(total)} />
                    </TipLine>
                  </>
                )}
                {view.running === index && data.incomplete?.asOfMs != null && <TipLine>{`Day in progress, as of ${formatUtcDay(data.incomplete.asOfMs)} ${formatUtcClock(data.incomplete.asOfMs)} UTC`}</TipLine>}
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
