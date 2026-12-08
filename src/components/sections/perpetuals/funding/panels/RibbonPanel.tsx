"use client";

import { useMemo } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import { formatDuration, formatUtcClock } from "@/lib/formatters/dateFormatting";
import { formatCount, formatFundingYearPercent, formatPoints, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { FundingHeadline, PerpsFunding } from "@/services/perps";
import { marketText } from "../../shared/labels";
import { headWord, headlineFigures, paidFigures } from "../model";
import { useFundingPanel, type FundingRead } from "../useFundingPanel";

const pick = (answer: PerpsFunding) => answer.headline;
const isEmpty = (data: FundingHeadline) => data.withRate === 0;

const share = (value: number | null) => formatShare(value, 1);

/**
 * The headline of the tab: the typical funding rate per year (the median when one market turns the average,
 * as the Overview does), the other statistic with the market that moves it, who pays, the next payment and
 * the dollars that move in a day. The `paid` block is part of this panel: without it the last cell is left out
 * and the panel says it is partial.
 */
export function RibbonPanel({ read }: { read: FundingRead }) {
  const state = useFundingPanel(read, pick, { isEmpty });
  const answer = read.data;
  const headline = answer?.headline.data ?? null;
  const readAt = answer?.headline.readAt ?? null;
  const figures = useMemo(() => (headline ? headlineFigures(headline, readAt) : null), [headline, readAt]);
  const paid = useMemo(() => (answer?.paid.data ? paidFigures(answer.paid.data) : null), [answer]);
  const status = state.status === "ready" && answer && !answer.paid.data ? "partial" : state.status;
  const influencer = figures?.influencer ?? null;

  return (
    <Panel
      id="perps-funding-ribbon"
      title="Funding"
      suffix="annualized"
      flush
      skeleton="kpis"
      emptyLabel="No market has a funding rate"
      // No sentence: the ribbon is two rows of cells in the image, which leaves no line for it at 14 px text.
      capture={{ filename: "funding" }}
      legend={
        <>
          <Legend items={[{ label: "Weighted by open interest" }]} />
          {figures && figures.skipped > 0 && <Legend items={[{ label: `${formatCount(figures.skipped)} ${figures.skipped === 1 ? "market" : "markets"} without a rate left out` }]} />}
        </>
      }
      {...state}
      status={status}
    >
      {figures && (
        <Ribbon count={paid && paid.totalUsd !== null ? 5 : 4}>
          <RibbonCell
            label={headWord(figures.headKind)}
            value={formatFundingYearPercent(figures.head)}
            lines={[
              ...(figures.native ? [{ label: "Native", value: formatFundingYearPercent(figures.native.value) }] : []),
              ...(figures.hip3 ? [{ label: "HIP-3", value: formatFundingYearPercent(figures.hip3.value) }] : []),
            ]}
          />
          <RibbonCell
            label={headWord(figures.headKind === "med" ? "avg" : "med")}
            value={formatFundingYearPercent(figures.other)}
            // The market that turns the average belongs to the average: it is told where the average is the second figure.
            lines={
              figures.headKind === "med"
                ? [
                    ...(influencer ? [{ label: `Without ${marketText(influencer.id)}`, value: formatFundingYearPercent(influencer.without) }] : []),
                    ...(figures.effectPts !== null ? [{ label: "Its effect", value: `${formatPoints(figures.effectPts, { signed: true })} pts` }] : []),
                  ]
                : []
            }
          />
          <RibbonCell
            label="Longs pay"
            value={formatCount(figures.longsPay)}
            split={[
              { value: figures.longsPay, tone: "native" },
              { value: figures.shortsPay, tone: "muted" },
            ]}
            lines={[
              { label: "Shorts pay", value: formatCount(figures.shortsPay), share: share(headline?.shares.shortsPay ?? null) },
              { label: "At zero", value: formatCount(figures.atZero), share: share(headline?.shares.atZero ?? null) },
            ]}
          />
          <RibbonCell
            label="Next payment"
            value={
              <>
                {formatUtcClock(figures.nextPaymentAt)}&nbsp;<span className="font-sans text-[12px] font-normal text-text-secondary">UTC</span>
              </>
            }
            lines={[
              { label: "Every", value: "1 hour" },
              ...(figures.secondsLeft !== null ? [{ label: "Left at read", value: formatDuration(figures.secondsLeft) }] : []),
            ]}
          />
          {paid && paid.totalUsd !== null && (
            <RibbonCell
              label="Paid per day, approx."
              value={formatUsdFigure(paid.totalUsd)}
              split={paid.longsPayUsd !== null && paid.shortsPayUsd !== null ? [{ value: paid.longsPayUsd, tone: "native" }, { value: paid.shortsPayUsd, tone: "muted" }] : undefined}
              lines={[
                { label: "By longs", value: formatUsdFigure(paid.longsPayUsd), share: share(paid.longsShare) },
                { label: "By shorts", value: formatUsdFigure(paid.shortsPayUsd), share: share(paid.shortsShare) },
              ]}
            />
          )}
        </Ribbon>
      )}
    </Panel>
  );
}
