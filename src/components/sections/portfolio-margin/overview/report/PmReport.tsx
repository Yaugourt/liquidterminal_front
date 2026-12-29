"use client";

import { PageSection } from "@/components/common";
import type { DataTableColumn } from "@/components/socle/DataTable";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { formatCount, truncateAddress } from "@/lib/formatters/numberFormatting";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { PmAccountRow, PmOverview, PmReserveRow } from "@/services/portfolio-margin";
import { useFundingLoan } from "@/services/portfolio-margin/funding-loan";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { createSourceList, readNote, ReportFigure, ReportTable } from "../../../perpetuals/shared/report-parts";
import { BlockLine } from "../../../hip3/shared/BlockLine";
import { debtRoom, nearLimit, oldestReadAt, pctText, ratioText, REASON, reservesByRole, usdText } from "../model";
import { FundingLoanChapter, fundingLoanSource } from "./FundingLoanChapter";

const lentOnly = (row: PmReserveRow, value: number | null) => (row.role === "collateral" ? <NoData reason={REASON.collateralNotBorrowed} /> : value === null ? <NoData reason={REASON.noPrice} /> : pctText(value));

const RESERVE_COLUMNS: DataTableColumn<PmReserveRow>[] = [
  { id: "name", header: "Reserve", width: "minmax(0,1fr)", cell: (row) => `${row.name}, ${row.role === "lent" ? "lent" : "collateral"}` },
  { id: "supplied", header: "Supplied", width: "88px", numeric: true, cell: (row) => (row.suppliedUsd === null ? <NoData reason={REASON.noPrice} /> : usdText(row.suppliedUsd)) },
  { id: "utilization", header: "Utilization", width: "84px", numeric: true, cell: (row) => lentOnly(row, row.utilization) },
  { id: "rate", header: "Borrow rate", width: "88px", numeric: true, cell: (row) => lentOnly(row, row.borrowRate) },
];

const accountColumns = (rows: readonly PmAccountRow[], reserves: readonly PmReserveRow[]): DataTableColumn<PmAccountRow>[] => [
  { id: "rank", header: "#", width: "28px", numeric: true, cell: (row) => String(rows.indexOf(row) + 1) },
  { id: "account", header: "Account", width: "minmax(100px,1fr)", cell: (row) => <span className="mono">{truncateAddress(row.address)}</span> },
  { id: "debt", header: "Debt", width: "64px", numeric: true, cell: (row) => usdText(row.debtUsd) },
  { id: "used", header: "Of collateral", width: "88px", numeric: true, cell: (row) => pctText(debtRoom(row, reserves)?.used) || <NoData reason="This account posts no collateral" /> },
  { id: "limit", header: "Limit", width: "56px", numeric: true, cell: (row) => pctText(debtRoom(row, reserves)?.limit) || <NoData reason="The collateral or its reserve is not read" /> },
  ...(rows.some((row) => row.marginRatio !== null) ? [{ id: "ratio", header: "Margin ratio", width: "96px", numeric: true, cell: (row: PmAccountRow) => (row.marginRatio === null ? <NoData reason={REASON.ratioNotRead} /> : ratioText(row.marginRatio)) }] : []),
];

/**
 * The Report of the Portfolio margin page: the same figures on paper, in three chapters (what is borrowed against what is
 * lent, the reserves, the accounts found) and the method. A chapter whose block is not read is one line, never a blank.
 */
export function PmReport({ data, onRetry }: { data: PmOverview; onRetry: () => void }) {
  const phone = useIsPhone();
  const loan = useFundingLoan().data;
  const g = data.glance.data;
  const reserves = data.reserves.data;
  const accounts = data.accounts.data;
  const readAt = oldestReadAt(data) ?? Date.now();
  const sources = createSourceList();
  const reservesSource = sources.cite("reserves", `Hyperliquid, the portfolio margin reserves${readNote(data.reserves.readAt)}.`);
  const capsSource = reserves ? sources.cite("caps", `Hyperliquid's documentation, the page "Portfolio margin", read ${formatUtcDay(reserves.capsSource.readAt)}.`) : null;
  const accountsSource = accounts ? sources.cite("accounts", `Hyperliquid, each account the scan found${readNote(data.accounts.readAt)}.`) : null;
  const loanText = fundingLoanSource(loan);
  const loanSource = loanText ? sources.cite("funding-loan", loanText) : null;
  const lent = reserves ? reservesByRole(reserves.rows).lent : [];
  const usdc = lent[0];

  const title =
    g && g.borrowed.usd !== null && g.lent.borrowedShare !== null ? `${usdText(g.borrowed.usd)} is borrowed through portfolio margin, ${pctText(g.lent.borrowedShare)} of what is supplied to lend` : "Portfolio margin borrowing and lending";
  const deck = usdc && usdc.borrowRate !== null && usdc.utilization !== null ? `${usdc.name} is ${pctText(usdc.utilization)} borrowed at ${pctText(usdc.borrowRate)} a year.` : undefined;
  const near = accounts && reserves ? nearLimit(accounts.borrowers, reserves.rows) : null;
  const topBorrowers = accounts ? accounts.borrowers.slice(0, 10) : [];

  return (
    <PageSection className="space-y-0">
      <ReportSheet
        kicker="Portfolio margin"
        title={title}
        deck={deck}
        readAt={new Date(readAt)}
        findings={[
          ...(g ? [{ id: "report-glance", text: "What is borrowed, lent and posted" }] : []),
          ...(reserves ? [{ id: "report-reserves", text: "Every reserve, its rates and its caps" }] : []),
          ...(accounts ? [{ id: "report-accounts", text: "The accounts found" }] : []),
          ...(loanSource ? [{ id: "report-funding-loan", text: "HYPE funding against the USDC loan" }] : []),
        ]}
        sources={sources.list()}
      >
        {g ? (
          <ReportChapter id="report-glance" n={1} subject="At a glance" title="What is borrowed, lent and posted">
            <p>
              {`Borrowed: ${usdText(g.borrowed.usd) || "not priced"}. Supplied to lend: ${usdText(g.lent.usd) || "not priced"}. Posted as collateral: ${usdText(g.collateral.usd) || "not priced"}. Lent and collateral are different tokens and are not added. Source ${reservesSource}.`}
            </p>
          </ReportChapter>
        ) : (
          <BlockLine name="The glance figures" block={data.glance} onRetry={onRetry} />
        )}
        {reserves ? (
          <ReportChapter
            id="report-reserves"
            n={2}
            subject="Reserves"
            title="Every reserve, its rates and its caps"
            figure={
              <ReportFigure label="Table 1" caption="Portfolio margin reserves" note={`Rates per year at the read. Sources ${reservesSource} and ${capsSource}.`}>
                <ReportTable caption="Portfolio margin reserves" columns={phone ? RESERVE_COLUMNS.filter((column) => column.id !== "utilization") : RESERVE_COLUMNS} rows={reserves.rows} rowId={(row) => String(row.token)} />
              </ReportFigure>
            }
          >
            <p>{`${formatCount(reserves.rows.length)} reserves are read: ${formatCount(lent.length)} lent and borrowed, ${formatCount(reserves.rows.length - lent.length)} posted as collateral only. The borrow rate follows the curve of Hyperliquid's documentation: 5% a year plus 4.75 times the utilization above 80%.`}</p>
          </ReportChapter>
        ) : (
          <BlockLine name="The reserves" block={data.reserves} onRetry={onRetry} />
        )}
        {accounts ? (
          <ReportChapter
            id="report-accounts"
            n={3}
            subject="Accounts"
            title="The accounts found"
            figure={
              topBorrowers.length > 0 ? (
                <ReportFigure label="Table 2" caption="The largest borrowers found" note={`Dollars at the oracle price of the read. Limit: the loan-to-value of the collateral posted. ${reserves ? `Sources ${accountsSource} and ${reservesSource}` : `Source ${accountsSource}`}.`}>
                  <ReportTable caption="The largest borrowers found" columns={accountColumns(topBorrowers, reserves?.rows ?? [])} rows={topBorrowers} rowId={(row) => row.address} />
                </ReportFigure>
              ) : undefined
            }
          >
            <p>
              {`The scan found ${formatCount(accounts.stats.found)} accounts in portfolio margin, ${formatCount(accounts.stats.withDebt)} of them with debt. They owe ${usdText(accounts.stats.debtUsd)}${g?.accounts?.coverage != null ? `, ${pctText(g.accounts.coverage)} of all that is borrowed` : ""}. Hyperliquid publishes no list of these accounts, so the rest of the debt is held by accounts not found.`}
            </p>
            {near && <p>{`${formatCount(near.near)} of the ${formatCount(near.of)} largest borrowers read owe within 5 points of what their collateral lets them borrow, or more. It is not a distance to liquidation: perpetual positions and other balances count too.`}</p>}
          </ReportChapter>
        ) : (
          <BlockLine name="The accounts" block={data.accounts} onRetry={onRetry} />
        )}
        {loan && loanSource && <FundingLoanChapter loan={loan} source={loanSource} n={4} table={3} />}
        <section aria-label="Method" className="mt-10 grid grid-cols-[56px_minmax(0,1fr)] gap-x-10 border-t-2 border-text-primary pt-5 max-[900px]:grid-cols-1">
          <h3 className="col-start-2 mb-1 text-[15px] font-semibold leading-6 max-[900px]:col-start-1">Method</h3>
          <div className="col-start-2 max-w-[72ch] space-y-3 text-[14px] leading-[22px] text-text-secondary max-[900px]:col-start-1">
            <p>The reserves are Hyperliquid&apos;s own reading. A reserve with a loan-to-value above 0 is collateral; at 0 it is lent and borrowed. Dollars are the token amounts at the oracle price of the read.</p>
            <p>The caps are the global caps of Hyperliquid&apos;s documentation, on the date given. The liquidation threshold of a collateral is 0.5 + 0.5 × its loan-to-value, as the documentation gives it.</p>
            <p>The accounts are the ones the scan found among the accounts the documented eligibility allows. Their figures are a floor of the whole, never presented as all of it. The liquidations of borrowers are not stored yet and are not shown.</p>
          </div>
        </section>
      </ReportSheet>
    </PageSection>
  );
}
