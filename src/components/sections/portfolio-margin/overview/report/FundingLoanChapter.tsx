"use client";

import { ReportChapter } from "@/components/socle/ReportSheet";
import type { DataTableColumn } from "@/components/socle/DataTable";
import { SOURCES } from "@/components/socle/sources";
import { formatCount, formatPct } from "@/lib/formatters/numberFormatting";
import type { FundingLoan } from "@/services/portfolio-margin/funding-loan";
import { readNote, ReportFigure, ReportTable } from "../../../perpetuals/shared/report-parts";

interface MeasureRow {
  label: string;
  value: string;
}
const COLUMNS: DataTableColumn<MeasureRow>[] = [
  { id: "measure", header: "Measure", width: "minmax(0,1fr)", cell: (row) => row.label },
  { id: "value", header: "Value", width: "96px", numeric: true, cell: (row) => row.value },
];
const rate = (value: number) => formatPct(value, { decimals: 1, fallback: "" });

/** The text of its source, for the list of the Report. Null while nothing is collected: the chapter is then left out. */
export const fundingLoanSource = (loan: FundingLoan | null): string | null => (loan?.block.data?.summary ? `${SOURCES.hypedexer.label}, the hourly funding of ${loan.coin} and the history of the ${loan.token} reserve${readNote(loan.block.readAt)}.` : null);

/** `source` is its number in the list. Whether the funding of a HYPE short paid the USDC loan, over the days read whole. */
export function FundingLoanChapter({ loan, source, n, table }: { loan: FundingLoan; source: number; n: number; table: number }) {
  const summary = loan.block.data?.summary;
  if (!summary) return null;
  return (
    <ReportChapter
      id="report-funding-loan"
      n={n}
      subject="Funding against the loan"
      title={`The funding of a ${loan.coin} short covered the ${loan.token} borrow rate on ${formatCount(summary.paid)} of ${formatCount(summary.days)} days`}
      figure={
        <ReportFigure label={`Table ${table}`} caption={`${loan.coin} funding and ${loan.token} loan, per year`} note={`Means of daily means, UTC, not compounded, on $1 of short and $1 of loan. Source ${source}.`}>
          <ReportTable
            caption={`${loan.coin} funding and ${loan.token} loan, per year`}
            columns={COLUMNS}
            rows={[
              { label: "Funding received by a short", value: rate(summary.funding) },
              { label: "Borrow rate paid", value: rate(summary.loan) },
              { label: "Funding less borrow rate", value: formatPct(summary.funding - summary.loan, { decimals: 1, signed: true, fallback: "" }) },
            ]}
            rowId={(row) => row.label}
          />
        </ReportFigure>
      }
    >
      <p>Fees are not counted, nor the price of the collateral or the risk of a liquidation. A day with too few readings is left out.</p>
    </ReportChapter>
  );
}
