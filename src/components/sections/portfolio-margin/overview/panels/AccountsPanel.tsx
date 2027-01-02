"use client";

import { useMemo, useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { TrackButton } from "@/components/socle/TrackButton";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount, truncateAddress } from "@/lib/formatters/numberFormatting";
import { usePmAccountsPage, type PmAccountRow, type PmAccounts, type PmOverview, type PmView } from "@/services/portfolio-margin";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { amountsText, debtRoom, nearLimit, pctText, ratioText, REASON, usdText } from "../model";
import type { PmRead } from "../read";
import { DebtBar } from "./cells";

const pick = (answer: PmOverview) => answer.accounts;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: PmAccounts) => data.stats.found === 0;
const VIEWS: ReadonlyArray<{ value: PmView; label: string }> = [
  { value: "borrowers", label: "Borrowers" },
  { value: "suppliers", label: "Suppliers" },
];

/** "Short 120.5 BTC, $10.6M": the hedges of an account on the perps of its collateral, largest first. */
const shortsText = (row: PmAccountRow) =>
  [...row.shorts]
    .sort((a, b) => b.notionalUsd - a.notionalUsd)
    .map((short) => `${short.coin} ${usdText(short.notionalUsd)}`)
    .join(", ");

function AccountCell({ address }: { address: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span title={address} className="mono truncate text-text-secondary">
        {truncateAddress(address)}
      </span>
      <span data-capture-hide>
        <TrackButton address={address} />
      </span>
    </span>
  );
}

const NO_COLLATERAL = "This account posts no collateral";

const ratioCell = (row: PmAccountRow) => (row.marginRatio === null ? <NoData reason={REASON.ratioNotRead} /> : ratioText(row.marginRatio));

/** A page of a view after the first: read when asked for, then every 60 s while shown. */
function useLaterPage(view: PmView, page: number) {
  const hook = usePmAccountsPage(view, page);
  const answer = hook.data;
  const matches = answer !== null && answer.list.data !== null && answer.list.data.view === view && answer.list.data.page === page;
  return { rows: matches ? (answer.list.data?.rows ?? []) : null, failed: hook.error !== null && !matches };
}

function LaterPage({ view, page, children }: { view: PmView; page: number; children: (rows: readonly PmAccountRow[] | null, failed: boolean) => React.ReactNode }) {
  const { rows, failed } = useLaterPage(view, page);
  return <>{children(rows, failed)}</>;
}

/**
 * The portfolio margin accounts the scan found, as Hyperliquid reads each of them: the borrowers ranked by debt, or the
 * suppliers ranked by what they lend. Hyperliquid publishes no list of these accounts, so the figures say how much of the
 * debt they cover. The margin ratio is Hyperliquid's own, shown only when it is read; a column no row fills folds away.
 * With `only`, one of the two lists without its switch: in Tables the two stand on their own.
 */
export function AccountsPanel({ read, only }: { read: PmRead; only?: PmView }) {
  const phone = useIsPhone();
  const [chosen, setView] = useState<PmView>("borrowers");
  const view = only ?? chosen;
  const [page, setPage] = useState(1);
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.accounts ?? null;
  const data = block?.data ?? null;
  const firstRows = useMemo(() => (data ? (view === "borrowers" ? data.borrowers : data.suppliers) : []), [data, view]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const stats = data?.stats ?? null;
  const reserves = useMemo(() => read.data?.reserves.data?.rows ?? [], [read.data]);
  const near = useMemo(() => (data ? nearLimit(data.borrowers, reserves) : null), [data, reserves]);
  const total = stats ? (view === "borrowers" ? stats.withDebt : stats.suppliers) : 0;
  const pageSize = data?.pageSize ?? 20;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const offset = (page - 1) * pageSize;

  const switchView = (next: PmView) => {
    setView(next);
    setPage(1);
  };

  const columnsFor = (rows: readonly PmAccountRow[]) => {
    const anyRatio = rows.some((row) => row.marginRatio !== null);
    const anyShort = rows.some((row) => row.shorts.length > 0);
    const anyLent = rows.some((row) => row.lentUsd > 0);
    const anyDebt = rows.some((row) => row.debtUsd > 0);
    const list: Array<FitColumn<PmAccountRow> | false> = [
      { id: "rank", header: "#", width: track(28), need: 28, fold: 0, numeric: true, cell: (row) => String(offset + rows.indexOf(row) + 1) },
      { id: "account", header: "Account", width: track(150, true), need: 150, fold: 0, cell: (row) => <AccountCell address={row.address} /> },
      view === "suppliers" && { id: "lent", header: "Lent", width: track(84), need: 84, fold: 0, numeric: true, cell: (row) => usdText(row.lentUsd) },
      view === "suppliers" && { id: "lentTokens", header: "Tokens lent", width: track(150), need: 150, fold: 3, cell: (row) => <span className="truncate">{amountsText(row.lent)}</span> },
      (view === "borrowers" || anyDebt) && { id: "debt", header: "Debt", width: track(84), need: 84, fold: view === "borrowers" ? 0 : 2, numeric: true, cell: (row) => usdText(row.debtUsd) },
      view === "borrowers" && {
        id: "room",
        header: "Debt of collateral",
        width: track(150, true),
        need: 150,
        fold: 0,
        cell: (row) => {
          const room = debtRoom(row, reserves);
          return room ? <DebtBar room={room} className="w-full" /> : <NoData reason={NO_COLLATERAL} />;
        },
      },
      view === "borrowers" && { id: "borrows", header: "Borrowed", width: track(150), need: 150, fold: 3, cell: (row) => <span className="truncate">{amountsText(row.borrows)}</span> },
      { id: "collateral", header: "Collateral", width: track(88), need: 88, fold: 1, numeric: true, cell: (row) => usdText(row.collateralUsd) },
      anyRatio && { id: "ratio", header: "Margin ratio", width: track(96), need: 96, fold: 0, numeric: true, cell: ratioCell },
      anyShort && { id: "shorts", header: "Perp shorts", width: track(130), need: 130, fold: 2, cell: (row) => (row.shorts.length > 0 ? <span className="truncate">{shortsText(row)}</span> : <span className="text-text-tertiary">None</span>) },
      view === "borrowers" && anyLent && { id: "alsoLent", header: "Also lends", width: track(120), need: 120, fold: 5, numeric: true, cell: (row) => (row.lent.length > 0 ? <span className="truncate" title={usdText(row.lentUsd)}>{amountsText(row.lent)}</span> : <span className="text-text-tertiary">None</span>) },
    ];
    return fitColumns(list.filter((column): column is FitColumn<PmAccountRow> => column !== false), phone ? 0 : boxWidth);
  };

  const tip = (row: PmAccountRow) => (
    <>
      <TipTitle>{truncateAddress(row.address)}</TipTitle>
      {row.borrows.length > 0 && (
        <TipLine>
          <TipFigure label="Borrowed" value={amountsText(row.borrows)} />
        </TipLine>
      )}
      {row.collateral.length > 0 && (
        <TipLine>
          <TipFigure label="Collateral" value={amountsText(row.collateral)} />
        </TipLine>
      )}
      {row.lent.length > 0 && (
        <TipLine>
          <TipFigure label="Lent" value={amountsText(row.lent)} />
        </TipLine>
      )}
      {row.shorts.length > 0 && (
        <TipLine>
          <TipFigure label="Perp shorts" value={shortsText(row)} />
        </TipLine>
      )}
    </>
  );

  const table = (rows: readonly PmAccountRow[]) => {
    const anyRatio = rows.some((row) => row.marginRatio !== null);
    return phone ? (
      <PhoneCards
        rows={rows}
        rowId={(row) => row.address}
        title={view === "borrowers" ? "Borrowers found" : "Suppliers found"}
        description={view === "borrowers" ? "The portfolio margin accounts found, by debt." : "The portfolio margin accounts found, by what they lend."}
        card={(row) => {
          const room = debtRoom(row, reserves);
          return (
            <PhoneCard
              head={
                <>
                  <span className="mono shrink-0 text-text-secondary">{offset + rows.indexOf(row) + 1}</span>
                  <AccountCell address={row.address} />
                  {view === "borrowers" && room && <DebtBar room={room} className="ml-auto w-[132px]" />}
                </>
              }
              values={
                view === "borrowers"
                  ? [
                      <CardValue key="d" label="Debt" value={usdText(row.debtUsd)} />,
                      <CardValue key="c" label="Collateral" value={usdText(row.collateralUsd)} />,
                      anyRatio ? <CardValue key="r" label="Margin ratio" value={ratioCell(row)} /> : <CardValue key="s" label="Perp shorts" words value={row.shorts.length > 0 ? shortsText(row) : "None"} />,
                    ]
                  : [<CardValue key="l" label="Lent" value={usdText(row.lentUsd)} />, <CardValue key="d" label="Debt" value={usdText(row.debtUsd)} />, <CardValue key="c" label="Collateral" value={usdText(row.collateralUsd)} />]
              }
            />
          );
        }}
      />
    ) : (
      <div ref={boxRef} className="min-w-0">
        <DataTable caption={view === "borrowers" ? "Borrowers found, by debt" : "Suppliers found, by what they lend"} columns={columnsFor(rows)} rows={rows} rowId={(row) => row.address} rowHeight={38} rowTip={tip} captureRows={10} emptyLabel="No account in this view" />
      </div>
    );
  };

  const pager =
    pages > 1 ? (
      <nav aria-label="Pages of accounts" className="mt-3 flex items-center gap-3 text-[12px] leading-4 text-text-secondary">
        <span aria-live="polite">{`${formatCount(offset + 1)} to ${formatCount(Math.min(total, offset + pageSize))} of ${formatCount(total)}`}</span>
        <span className="ml-auto flex gap-2">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="focus-ring inline-flex h-7 items-center rounded-control border border-border-subtle px-3 text-text-primary hover:border-border-strong disabled:cursor-default disabled:opacity-45 max-[760px]:h-11">
            Previous
          </button>
          <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} className="focus-ring inline-flex h-7 items-center rounded-control border border-border-subtle px-3 text-text-primary hover:border-border-strong disabled:cursor-default disabled:opacity-45 max-[760px]:h-11">
            Next
          </button>
        </span>
      </nav>
    ) : null;

  const claim = stats && stats.topShare.share !== null ? `The ${stats.topShare.of} largest borrowers found hold ${pctText(stats.topShare.share)} of the debt found.` : undefined;

  return (
    <Panel
      id={only === "suppliers" ? "pm-suppliers" : "pm-accounts"}
      title={only === "suppliers" ? "Suppliers found" : only === "borrowers" ? "Borrowers found" : "Accounts found"}
      suffix={view === "borrowers" ? "by debt" : "by what they lend"}
      control={only ? undefined : <PanelSegment label="View" options={VIEWS} value={view} onChange={switchView} />}
      capture={{ filename: `portfolio-margin-${view}`, claim }}
      figures={
        stats && (
          <Figures>
            {view === "borrowers" ? (
              <>
                <Figure label="Debt of the accounts found" value={usdText(stats.debtUsd)} sub={`${formatCount(stats.withDebt)} accounts with debt`} />
                <Figure label={`Held by the top ${stats.topShare.of}`} size="sm" value={stats.topShare.share === null ? <NoData reason="No debt is found" /> : pctText(stats.topShare.share)} sub="of the debt found" />
                <Figure label="Median debt" size="sm" value={stats.medianDebtUsd === null ? <NoData reason="No debt is found" /> : usdText(stats.medianDebtUsd)} sub="per account with debt" />
                {near && <Figure label="Near their limit" size="sm" value={`${formatCount(near.near)} of ${formatCount(near.of)}`} sub={`largest borrowers, ${pctText(near.debtShare)} of their debt`} />}
              </>
            ) : (
              <>
                <Figure label="Lent by the accounts found" value={usdText(stats.lentUsd)} sub={`${formatCount(stats.suppliers)} accounts lend`} />
                <Figure label="Accounts checked" size="sm" value={formatCount(stats.checked)} sub={`${formatCount(stats.found)} in portfolio margin`} />
              </>
            )}
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            { label: "Dollars at the oracle price of the read" },
            ...(view === "borrowers"
              ? [
                  { label: "Bar: debt as a share of the collateral" },
                  { label: "Mark: the most this collateral lets borrow" },
                  { label: "Near: within 5 points of it, or past" },
                  { label: "Not a distance to liquidation: perps and other balances count too" },
                ]
              : []),
            ...(stats && stats.ratiosRead > 0 ? [{ label: "Margin ratio: Hyperliquid's, liquidatable above 0.95" }] : []),
          ]}
        />
      }
      emptyLabel="No portfolio margin account is found yet"
      skeletonSize={10}
      reserveHeight={420}
      {...state}
    >
      {page === 1 ? (
        table(firstRows)
      ) : (
        <LaterPage view={view} page={page}>
          {(rows, failed) => (rows ? table(rows) : <p className="py-6 text-[13px] text-text-secondary">{failed ? "This page could not be read. It is asked again by itself." : "Reading the page"}</p>)}
        </LaterPage>
      )}
      {pager}
    </Panel>
  );
}
