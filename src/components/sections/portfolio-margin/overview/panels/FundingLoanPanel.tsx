"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { StatusLine } from "@/components/socle/StatusLine";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatPct } from "@/lib/formatters/numberFormatting";
import { FUNDING_LOAN_REASON, useFundingLoan, type FundingLoan, type FundingLoanDay } from "@/services/portfolio-margin/funding-loan";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { TimeLines, type TimePoint } from "../../../perpetuals/shared/checkup/TimeLines";
import { useReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";

const EXPECTED = ["hypedexer"] as const;
const pick = (answer: FundingLoan) => answer.block;
/** The switch of the paid read is off, or its first read is not made: nothing failed. */
const EMPTY: Readonly<Record<string, string>> = {
  [FUNDING_LOAN_REASON.OFF]: "Not collected yet",
  [FUNDING_LOAN_REASON.WAITING]: "The first reading is not made yet",
  [FUNDING_LOAN_REASON.NOT_COVERED]: "The data source does not cover the funding of HYPE",
};

const DAY_MS = 86_400_000;
const rateText = (rate: number | null) => (rate === null ? "not read" : formatPct(rate, { decimals: 1, fallback: "" }));
const dayText = (row: FundingLoanDay) => formatUtcDay(Date.parse(row.day));
const gapText = (row: FundingLoanDay) => (row.funding === null || row.loan === null ? null : formatPct(row.funding - row.loan, { decimals: 1, signed: true, fallback: "" }));
const pointsOf = (days: readonly FundingLoanDay[], key: "funding" | "loan"): TimePoint[] => days.flatMap((row) => (row[key] === null ? [] : [{ at: Date.parse(row.day), value: row[key] }]));

/** Does the funding of a HYPE short pay the USDC loan? Both as a yearly rate on one dollar, fees left out. */
export function FundingLoanPanel() {
  const phone = useIsPhone();
  const read = useReadState(useFundingLoan());
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const data = read.data?.block.data ?? null;
  const nothing = read.data ? EMPTY[read.data.block.reasons[0]] : undefined;
  const days = data?.days ?? [];
  const summary = data?.summary ?? null;

  // The switch is off: one line, not a box as tall as a chart. On a phone the header of the fold is the title.
  if (read.data?.block.reasons[0] === FUNDING_LOAN_REASON.OFF) return <StatusLine title={phone ? "Not collected yet" : "HYPE funding against the USDC loan: not collected yet"}>The daily funding of HYPE is not read. The rate of the loan is in the charts of the page.</StatusLine>;

  return (
    <Panel
      id="pm-funding-loan"
      title="HYPE funding against the USDC loan"
      suffix="per year"
      capture={{ filename: "portfolio-margin-funding-against-loan", claim: summary ? `The funding of a HYPE short covered the USDC borrow rate on ${summary.paid} of ${summary.days} days, fees not counted.` : undefined }}
      figures={
        summary && (
          <Figures>
            <Figure label="Days the funding covered the loan" value={`${formatCount(summary.paid)} of ${formatCount(summary.days)}`} />
            <Figure label="HYPE funding, mean" value={rateText(summary.funding)} />
            <Figure label="USDC loan, mean" value={rateText(summary.loan)} />
          </Figures>
        )
      }
      legend={
        data && (
          <Legend
            items={[
              { label: "Funding of a HYPE short: received above 0, paid under it", tone: "hip3" },
              { label: "USDC borrow rate (dotted)", tone: "native" },
              { label: "Daily means of closed days, UTC, on $1 of short and $1 of loan, not compounded" },
              { label: "Fees are not counted" },
              ...(data.daysMissing > 0 ? [{ label: `${formatCount(data.daysMissing)} ${data.daysMissing === 1 ? "day" : "days"} with too few readings, left empty` }] : []),
            ]}
          />
        )
      }
      skeleton="block"
      reserveHeight={320}
      {...state}
      status={nothing ? "empty" : state.status}
      emptyLabel={nothing}
    >
      {data && (
        <ChartFill height={phone ? 230 : 280}>
          {(height) => (
        <TimeLines
          lines={[
            { id: "funding", stroke: "stroke-series-1", fill: "fill-series-1", points: pointsOf(days, "funding"), joinWithin: DAY_MS },
            { id: "loan", stroke: "stroke-text-primary", fill: "fill-text-primary", dashed: true, points: pointsOf(days, "loan"), joinWithin: DAY_MS },
          ]}
          stops={days.map((row) => Date.parse(row.day))}
          axis={(value) => `${Number((value * 100).toFixed(1))}%`}
          height={height}
          label="Funding of a HYPE short and USDC borrow rate per year, by day"
          describe={(index) => `${dayText(days[index])}: funding ${rateText(days[index].funding)}, loan ${rateText(days[index].loan)}`}
          tip={(index) => {
            const row = days[index];
            const gap = gapText(row);
            return (
              <>
                <TipTitle>{dayText(row)}</TipTitle>
                <TipLine>
                  <TipFigure label="Funding" value={rateText(row.funding)} />
                  <TipFigure label="Loan" value={rateText(row.loan)} />
                </TipLine>
                {gap && (
                  <TipLine>
                    <TipFigure label="Funding less loan" value={gap} />
                  </TipLine>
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
