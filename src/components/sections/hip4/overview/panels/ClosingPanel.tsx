"use client";

import { useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4ClosingSoon, Hip4MarketRow, Hip4Overview } from "@/services/hip4";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { ClosesCell, MarketCell } from "../../shared/MarketCell";
import { MarketLink } from "../../shared/MarketLink";
import { categoryText, closeKeyText, closesText, collateralText, contractsText, REASON, titlesAreNumbers } from "../../shared/labels";
import { columnEmpty } from "../model";
import type { Hip4Read } from "../read";

const pick = (answer: Hip4Overview) => answer.closingSoon;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: Hip4ClosingSoon) => data.rows.length === 0;

const contractsCell = (row: Hip4MarketRow) => (row.contracts24h === null ? <NoData reason={REASON.contracts} /> : contractsText(row.contracts24h));

/**
 * The next closing times, the nearest first: when, which market, how many contracts it traded in 24 hours. "In" counts from
 * the read, so a duration never moves between two reads. The counts of the markets that close later or give no closing
 * time sit in the figures: with the windows of the ribbon they account for every open market once.
 */
export function ClosingPanel({ read }: { read: Hip4Read }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.closingSoon ?? null;
  const rows = useMemo(() => block?.data?.rows ?? [], [block]);
  const g = read.data?.glance.data ?? null;
  // Durations count from the read of the market list, not from the block's oldest input (the template registry is read hourly).
  const readAt = read.data?.asOf.marketsAt ?? block?.readAt ?? null;
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();

  const columns = useMemo(() => {
    const noContracts = columnEmpty(rows, (row) => row.contracts24h);
    const list: Array<FitColumn<Hip4MarketRow> | false> = [
      { id: "closes", header: "Closes, UTC", width: track(88), need: 88, fold: 0, cell: (row) => <ClosesCell row={row} readAt={readAt} until /> },
      { id: "market", header: "Market", width: track(220, true), need: 220, fold: 0, cell: (row) => <MarketCell row={row} /> },
      !noContracts && { id: "contracts", header: "Contracts, 24h", width: track(92), need: 92, fold: 1, numeric: true, cell: contractsCell },
    ];
    return fitColumns(list.filter((column): column is FitColumn<Hip4MarketRow> => column !== false), phone ? 0 : boxWidth);
  }, [rows, readAt, phone, boxWidth]);

  const tip = (row: Hip4MarketRow) => (
    <>
      <TipTitle>{row.title}</TipTitle>
      <TipLine>
        <TipFigure label="Category" value={categoryText(row.category)} />
        <TipFigure label="Deployer" value={row.deployer} />
        <TipFigure label="Outcomes" value={formatCount(row.outcomeCount)} />
      </TipLine>
      <TipLine>
        {row.contracts24h !== null && <TipFigure label="Contracts, 24h" value={contractsText(row.contracts24h)} />}
        {row.collateralUsdc !== null && <TipFigure label="Collateral, USDC" value={collateralText(row.collateralUsdc)} />}
      </TipLine>
      {row.closesAt !== null && row.closesKey !== null && (
        <TipLine>
          <TipFigure label="Closes" value={`${closesText(row.closesAt, readAt)} UTC`} />
          <TipFigure label="Key" value={closeKeyText(row.closesKey)} />
        </TipLine>
      )}
    </>
  );

  const first = rows[0];
  const claim = first && first.closesAt !== null ? `${formatCount(rows.length)} markets are next to close, the first at ${closesText(first.closesAt, readAt)} UTC.` : undefined;
  const legend = [{ label: "In: counted from the read", captureHide: true }, ...(block && titlesAreNumbers(block.reasons) ? [{ label: "A market shows its number while its title is not read" }] : [])];

  return (
    <Panel
      id="hip4-closing"
      title="Closing soon"
      suffix={`next ${formatCount(rows.length)} closing times`}
      capture={{ filename: "hip4-closing-soon", claim }}
      figures={
        g && (
          <Figures>
            <Figure label="Closing later" value={formatCount(g.closes.later)} sub="after 7 days" />
            <Figure label="No closing time" size="sm" value={formatCount(g.closes.noKey)} sub="the market gives no date" />
          </Figures>
        )
      }
      legend={<Legend items={legend} />}
      emptyLabel="No market is about to close"
      skeletonSize={6}
      reserveHeight={360}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => `${row.kind}-${row.id}`}
          title="Closing soon"
          description="The next closing times, the nearest first."
          card={(row) => (
            <PhoneCard
              head={
                <MarketLink market={row} className="min-w-0 truncate" title={row.title}>
                  {row.title}
                </MarketLink>
                <span className="min-w-0 break-words">{row.title}</span>
              }
              values={[<CardValue key="t" label="Closes, UTC" value={<ClosesCell row={row} readAt={readAt} until />} />, <CardValue key="c" label="Contracts, 24h" value={contractsCell(row)} />]}
            />
          )}
        />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption="The next closing times, the nearest first" columns={columns} rows={rows} rowId={(row) => `${row.kind}-${row.id}`} rowHeight={38} rowTip={tip} captureRows={8} emptyLabel="No market is about to close" />
        </div>
      )}
    </Panel>
  );
}
