"use client";

import { useEffect, useMemo, useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { useHip3DexHistory, type Hip3DexHistory, type Hip3HistoryRange } from "@/services/hip3";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { StatusLine } from "../../../perpetuals/shared/checkup/StatusLine";
import { useMatchedReadState } from "../../../perpetuals/shared/read";
import { settleBlock } from "../../../perpetuals/shared/useBlocksPanel";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { DexStackedBars } from "../../shared/DexStackedBars";
import { hip3Door } from "../../shared/doors";
import { changeText, dateText } from "../../shared/labels";
import { DEX_HISTORY_WINDOWS, rangeWords } from "../labels";
import { DEX_HISTORY_ROUTINE, dexHistoryValues, dexHistoryWords, recordedSince, type DexHistoryMeasure } from "../model";
import { useReportedRead } from "../../../perpetuals/market/reads";

const EXPECTED = ["liquidterminal"] as const;
const pick = (answer: Hip3DexHistory) => settleBlock(answer.history, DEX_HISTORY_ROUTINE);

const MEASURES: ReadonlyArray<{ value: DexHistoryMeasure; label: string }> = [
  { value: "volume", label: "Volume" },
  { value: "oi", label: "Open interest" },
];
const WINDOW_OPTIONS = DEX_HISTORY_WINDOWS.map((window) => ({ value: window.value, label: window.label }));

const usdOrDash = (value: number | null | undefined, reason: string) => (value === null || value === undefined ? <NoData reason={reason} /> : formatUsdFigure(value));
const NO_DAY = "No full day is recorded in this window";

/**
 * The daily volume (or open interest) of one DEX over a window, one bar a day, from the service's own daily table. It
 * is read when its place nears the screen and again when a window is picked, never on a timer (the table is written
 * once a day). A halted DEX opens on every recorded day, because its last days are all it has; an active one on 30. The
 * day in progress is a lighter bar and is left out of every figure. A DEX with no row in the table is one line.
 */
export function HistoryPanel({ dex, halted, onLine }: { dex: string; halted: boolean; onLine?: (isLine: boolean) => void }) {
  const [range, setRange] = useState<Hip3HistoryRange>(halted ? "all" : "30d");
  const [measure, setMeasure] = useState<DexHistoryMeasure>("volume");
  const hook = useHip3DexHistory(dex, range);
  const read = useMatchedReadState(hook, (answer) => answer.range === range);
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.history ?? null;
  const data = block?.data ?? null;
  useReportedRead("history", data !== null ? block?.readAt ?? null : null);

  const failure = block ? dexHistoryWords(block, dex) : null;
  const decided = block !== null;
  useEffect(() => {
    if (decided) onLine?.(failure !== null);
  }, [decided, failure !== null, onLine]); // eslint-disable-line react-hooks/exhaustive-deps

  const words = rangeWords(range);
  const values = useMemo(() => (data ? dexHistoryValues(data, measure) : []), [data, measure]);
  const control = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <PanelSegment label="Series" options={MEASURES} value={measure} onChange={setMeasure} />
      <PanelSegment label="Window" options={WINDOW_OPTIONS} value={range} onChange={setRange} />
    </div>
  );

  if (failure) {
    return (
      <StatusLine title={failure.title} control={control} action={failure.retry ? { label: "Retry", onClick: hook.refetch } : undefined}>
        {failure.text}
      </StatusLine>
    );
  }

  const figs = data?.series.figures;
  const volume = figs?.volume;
  const oi = figs?.openInterest;
  const figures =
    data && volume && oi ? (
      <Figures>
        {measure === "volume" ? (
          halted ? (
            <>
              <Figure label="Last traded" value={volume.lastTradedDay === null ? <NoData reason="No day with volume is recorded in this window" /> : dateText(volume.lastTradedDay)} sub="last UTC day with volume" />
              <Figure label={`${words === "all recorded days" ? "Recorded" : words} total`} size="sm" value={usdOrDash(volume.totalUsd, NO_DAY)} sub={volume.daysPresent < volume.daysInRange ? `${volume.daysPresent} of ${volume.daysInRange} days` : undefined} />
              <Figure label="Peak day" size="sm" value={usdOrDash(volume.peakDay?.volumeUsd, NO_DAY)} sub={volume.peakDay ? dateText(volume.peakDay.day) : undefined} />
              <Figure label="Days with volume" size="sm" value={`${formatCount(volume.daysWithVolume)} of ${formatCount(volume.daysInRange)}`} />
            </>
          ) : (
            <>
              <Figure label="Last full day" value={usdOrDash(volume.lastDay?.volumeUsd, NO_DAY)} sub={volume.lastDay ? `${dateText(volume.lastDay.day)}, UTC day` : undefined} />
              <Figure
                label={`${words.replace(" days", "-day")} total`}
                size="sm"
                value={usdOrDash(volume.totalUsd, NO_DAY)}
                sub={volume.dailyMeanUsd === null ? undefined : volume.daysPresent < volume.daysInRange ? `${volume.daysPresent} of ${volume.daysInRange} days` : `${formatUsdFigure(volume.dailyMeanUsd)} a day`}
              />
              <Figure label="Peak day" size="sm" value={usdOrDash(volume.peakDay?.volumeUsd, NO_DAY)} sub={volume.peakDay ? dateText(volume.peakDay.day) : undefined} />
              <Figure label="Last 7 days" size="sm" value={volume.last7VsPrev7 === null ? <NoData reason="It needs 14 recorded days: the last 7 and the 7 before" /> : changeText(volume.last7VsPrev7)} sub="against the 7 before" />
            </>
          )
        ) : (
          <>
            <Figure label="Last full day" value={usdOrDash(oi.lastDay?.oiUsd, NO_DAY)} sub={oi.lastDay ? `${dateText(oi.lastDay.day)}, UTC day` : undefined} />
            <Figure label="Peak day" size="sm" value={usdOrDash(oi.peakDay?.oiUsd, NO_DAY)} sub={oi.peakDay ? dateText(oi.peakDay.day) : undefined} />
          </>
        )}
      </Figures>
    ) : undefined;

  const since = data ? recordedSince(data) : null;
  const claim = data && volume && measure === "volume" && volume.totalUsd !== null ? `${dex} traded ${formatUsdFigure(volume.totalUsd)} over ${words}${volume.last7VsPrev7 !== null ? `, the last 7 days ${changeText(volume.last7VsPrev7)} on the 7 before` : ""}.` : undefined;
  const legend = data ? (
    <Legend
      items={[
        { label: "Each day is the 24 hours to its 23:00 UTC sample" },
        ...(data.incomplete ? [{ label: "The lighter bar is the day in progress" }] : []),
        ...(since !== null ? [{ label: `Recorded since ${dateText(since)}` }] : []),
        ...(data.coverage.missingDays > 0 ? [{ label: `${data.coverage.missingDays} ${data.coverage.missingDays === 1 ? "day" : "days"} missing` }] : []),
      ]}
    />
  ) : undefined;

  return (
    <Panel
      id="hip3-dex-history"
      title={measure === "volume" ? "Volume" : "Open interest"}
      suffix={words}
      control={control}
      controlWraps
      capture={{ filename: `hip3-dex-${dex}-history`, claim }}
      figures={figures}
      legend={legend}
      door={hip3Door("Overview")}
      skeleton="block"
      emptyLabel="Nothing recorded in this window"
      reserveHeight={260}
      {...state}
    >
      {data && values.length > 0 && (
        <DexStackedBars
          days={data.days}
          stacks={[{ key: dex, fill: "fill-series-1", values }]}
          runningIndex={data.incomplete ? data.days.indexOf(data.incomplete.day) : null}
          label={`${measure === "volume" ? "Daily volume" : "Open interest at the end of each day"} of ${dex} over ${words}`}
          tip={(index) => {
            const day = data.days[index];
            const value = values[index];
            const markets = data.series.markets[index];
            return (
              <>
                <TipTitle>{dateText(day)}, UTC day</TipTitle>
                {value === null || value === undefined ? (
                  <TipLine>Not recorded</TipLine>
                ) : (
                  <TipLine>
                    <TipFigure label={measure === "volume" ? "Volume" : "Open interest"} value={formatUsdFigure(value)} />
                    {markets !== null && markets !== undefined && <TipFigure label="Markets" value={formatCount(markets)} />}
                  </TipLine>
                )}
                {data.incomplete?.day === day && data.incomplete.asOfMs != null && <TipLine>{`Day in progress, as of ${formatUtcDay(data.incomplete.asOfMs)} ${formatUtcClock(data.incomplete.asOfMs)} UTC`}</TipLine>}
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
