"use client";

import { useMemo } from "react";
import { Bars } from "@/components/socle/charts/Bars";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsPositioning, PositioningHours } from "@/services/perps";
import { hourText } from "../../shared/labels";
import { bookSeries, MIN_BOOK_HOURS } from "../charts-model";
import { COHORT_NOT_MARKET, cohortNoun, historyIsWarming, windowWords } from "../model";
import { usePositioningHistoryPanel, type PositioningRead } from "../usePositioningPanel";

const pick = (answer: PerpsPositioning) => answer.history;
/** Hours between two words of the time axis at least: a day over 7 days, five days over 30. Twice that on a phone, where the first word is pushed in from the edge. */
const WORDS_EVERY: Record<PositioningHours, number> = { 24: 1, 168: 24, 720: 120 };

/** On a phone 30 days of hours are thinner than a pixel each and would paint over a missing one: one hour in four is drawn. */
const PHONE_STEP: Record<PositioningHours, number> = { 24: 1, 168: 1, 720: 4 };

/**
 * "Size of the book": what the cohort held long and short at each hour of the window of Net bias, in dollars, longs
 * stacked above shorts. It says whether a share moved because one side grew or because the other shrank.
 */
export function BookPanel({ read, hours }: { read: PositioningRead; hours: PositioningHours }) {
  const answer = read.data;
  const phone = useIsPhone();
  const state = usePositioningHistoryPanel(read, pick);
  const series = answer?.history.data ?? null;
  const book = useMemo(() => (series ? bookSeries(series) : null), [series]);
  const step = phone ? PHONE_STEP[hours] : 1;
  // Counted back from the last hour, so the latest one is always drawn.
  const drawn = useMemo(() => (book ? book.hours.filter((_, index) => (book.hours.length - 1 - index) % step === 0) : []), [book, step]);
  const noun = cohortNoun(answer?.cohort.data ?? null);
  const warming = answer !== null && answer.history.status === "unavailable" && historyIsWarming(answer.history.reasons);
  // A block read in part is not "ok", so too few hours is said here, whatever the block's own state.
  const tooFew = series !== null && (book?.present ?? 0) < MIN_BOOK_HOURS;
  const { first, last } = book ?? { first: null, last: null };
  const since = first ? `since ${hourText(first.time)}` : "";

  return (
    <Panel
      id="perps-pos-book"
      title="Size of the book"
      suffix={`long and short, hourly, ${windowWords(hours)}`}
      emptyLabel={warming ? "Building the history" : `Fewer than ${MIN_BOOK_HOURS} hours stored`}
      capture={{
        filename: "positioning-book-size",
        claim: last ? `On ${hourText(last.time)} the ${noun} held ${formatUsdFigure(last.longUsd)} long and ${formatUsdFigure(last.shortUsd)} short.` : undefined,
      }}
      figures={
        book &&
        !tooFew &&
        last && (
          <Figures>
            <Figure label="Long, last hour" value={formatUsdFigure(last.longUsd)} />
            <Figure size="sm" label="Long, change" value={formatUsdFigure(book.longChangeUsd, { signed: true })} sub={since} />
            <Figure size="sm" label="Short, last hour" value={formatUsdFigure(last.shortUsd)} />
            <Figure size="sm" label="Short, change" value={formatUsdFigure(book.shortChangeUsd, { signed: true })} sub={since} />
          </Figures>
        )
      }
      legend={
        book &&
        !tooFew && (
          <>
            <Legend items={[{ label: "Long", tone: "native" }, { label: "Short", tone: "muted" }]} />
            <Legend items={[{ label: "$ held at each hour; the whole bar is long plus short" }]} />
            <Legend items={[{ label: `${formatCount(book.present)} of ${formatCount(book.hours.length)} hours${book.present < book.hours.length ? ", the others hatched" : ""}` }]} />
            {step > 1 && <Legend items={[{ label: "One hour in four is drawn" }]} />}
            <Legend items={[{ label: "Prices and a new pick of wallets each hour move the sizes too" }]} />
            <Legend items={[{ label: COHORT_NOT_MARKET }]} />
          </>
        )
      }
      skeleton="block"
      reserveHeight={220}
      {...state}
      status={warming || tooFew ? "empty" : state.status}
    >
      {book && !tooFew && (
        <ChartFill height={220}>
          {(height) => (
            <Bars
              label={`Long and short positions of ${noun}, in dollars, hourly over ${windowWords(hours)}, longs above shorts`}
              from="end"
              minEvery={(WORDS_EVERY[hours] * (phone ? 2 : 1)) / step}
              height={height}
              bars={drawn.map((hour) => ({
                key: String(hour.time),
                value: hour.longUsd === null || hour.shortUsd === null ? null : hour.longUsd + hour.shortUsd,
                parts: [
                  { value: hour.shortUsd ?? 0, className: "fill-border-strong" },
                  { value: hour.longUsd ?? 0, className: "fill-text-primary" },
                ],
              }))}
              axisText={(value) => formatUsdAxis(value)}
              slotText={(index) => {
                const time = drawn[index]?.time ?? 0;
                return hours === 24 ? formatUtcClock(time) : formatUtcDay(time);
              }}
              tip={(index) => {
                const hour = drawn[index];
                if (!hour) return null;
                return (
                  <>
                    <TipTitle>{hourText(hour.time)}</TipTitle>
                    {hour.longUsd === null || hour.shortUsd === null ? (
                      <span className="text-text-secondary">No hour stored</span>
                    ) : (
                      <>
                        <TipLine>
                          <TipFigure label="Long" value={formatUsdFigure(hour.longUsd)} />
                          <TipFigure label="Short" value={formatUsdFigure(hour.shortUsd)} />
                        </TipLine>
                        <TipLine>
                          <TipFigure label="Both" value={formatUsdFigure(hour.longUsd + hour.shortUsd)} />
                          {hour.wallets !== null && <TipFigure label="Wallets" value={formatCount(hour.wallets)} />}
                        </TipLine>
                      </>
                    )}
                  </>
                );
              }}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
