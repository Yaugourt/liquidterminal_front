"use client";

import { useMemo, useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4MarketRow, Hip4Overview } from "@/services/hip4";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { pctText } from "../../../hip3/shared/labels";
import { ClosesCell, MarketCell } from "../../shared/MarketCell";
import { MarketLink } from "../../shared/MarketLink";
import { categoryText, closeKeyText, closesText, collateralText, contractsText, REASON, titlesAreNumbers } from "../../shared/labels";
import { columnEmpty, MEASURES, topFigures, type Measure } from "../model";
import type { Hip4Read } from "../read";

const pick = (answer: Hip4Overview) => answer.mostTraded;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: { byContracts: readonly Hip4MarketRow[] }) => data.byContracts.length === 0;
const OPTIONS = MEASURES.map(({ value, label }) => ({ value, label }));

const contractsCell = (row: Hip4MarketRow) => (row.contracts24h === null ? <NoData reason={REASON.contracts} /> : contractsText(row.contracts24h));
const collateralCell = (row: Hip4MarketRow) => (row.collateralUsdc === null ? <NoData reason={REASON.collateral} /> : collateralText(row.collateralUsdc));

/**
 * The ten markets with the most contracts, or with the most collateral, in the last 24 hours: one switch, both lists are in
 * the answer, so it reads nothing. Every order is by the named measure, never by title. A title is the market's own words
 * (third-party data): it sits in its own cell and never in a sentence of ours. The table never scrolls sideways on a desktop
 * width: the closing time folds first and stays in the row's tip.
 */
export function MostTradedPanel({ read }: { read: Hip4Read }) {
  const phone = useIsPhone();
  const [measure, setMeasure] = useState<Measure>("contracts");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.mostTraded ?? null;
  const data = block?.data ?? null;
  const rows = useMemo(() => (data ? (measure === "contracts" ? data.byContracts : data.byCollateral) : []), [data, measure]);
  const glance = read.data?.glance.data ?? null;
  // Closing dates are placed against the read of the market list, as in Closing soon.
  const readAt = read.data?.asOf.marketsAt ?? block?.readAt ?? null;
  const figures = useMemo(() => topFigures(rows, measure, glance ? { contracts: glance.contracts24h, collateral: glance.collateralUsdc.value } : null), [rows, measure, glance]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const words = MEASURES.find((entry) => entry.value === measure)?.words ?? measure;

  const columns = useMemo(() => {
    const noClose = columnEmpty(rows, (row) => row.closesAt);
    const list: Array<FitColumn<Hip4MarketRow> | false> = [
      { id: "rank", header: "#", width: track(28), need: 28, fold: 0, numeric: true, cell: (row) => String(rows.indexOf(row) + 1) },
      { id: "market", header: "Market", width: track(240, true), need: 240, fold: 0, cell: (row) => <MarketCell row={row} /> },
      { id: "contracts", header: "Contracts, 24h", width: track(100), need: 100, fold: 0, numeric: true, cell: contractsCell },
      { id: "collateral", header: "Collateral, USDC", width: track(112), need: 112, fold: 0, numeric: true, cell: collateralCell },
      !noClose && { id: "closes", header: "Closes, UTC", width: track(96), need: 96, fold: 1, cell: (row) => <ClosesCell row={row} readAt={readAt} /> },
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

  const showsClose = columns.some((column) => column.id === "closes");
  const legend = [...(showsClose ? [{ label: "Closes: the date the market gives, the tip says which one" }] : []), ...(block && titlesAreNumbers(block.reasons) ? [{ label: "A market shows its number while its title is not read" }] : [])];
  const main = figures.main;
  const other = figures.other;
  const claim =
    main.value !== null && main.share !== null ? `The ten markets with the most ${words} hold ${pctText(main.share)} of all ${words} in 24 hours.` : undefined;

  return (
    <Panel
      id="hip4-most-traded"
      title="Most traded"
      suffix={`24h, by ${words}`}
      control={<PanelSegment label="Measure" options={OPTIONS} value={measure} onChange={setMeasure} />}
      capture={{ filename: "hip4-most-traded", claim }}
      figures={
        data && (
          <Figures>
            <Figure
              label={measure === "contracts" ? "Contracts of the top 10" : "Collateral of the top 10, USDC"}
              value={main.value === null ? <NoData reason={measure === "contracts" ? REASON.contracts : REASON.collateral} /> : measure === "contracts" ? contractsText(main.value) : collateralText(main.value)}
              sub={main.share === null ? undefined : `${pctText(main.share)} of all ${words}`}
            />
            <Figure
              label={measure === "contracts" ? "Collateral of the same markets, USDC" : "Contracts of the same markets"}
              size="sm"
              value={other.value === null ? <NoData reason={measure === "contracts" ? REASON.collateral : REASON.contracts} /> : measure === "contracts" ? collateralText(other.value) : contractsText(other.value)}
              sub={other.share === null ? undefined : `${pctText(other.share)} of all ${measure === "contracts" ? "collateral" : "contracts"}`}
            />
          </Figures>
        )
      }
      legend={legend.length > 0 ? <Legend items={legend} /> : undefined}
      emptyLabel="No market is traded"
      skeletonSize={8}
      reserveHeight={420}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => `${row.kind}-${row.id}`}
          title="Most traded markets"
          description={`The ten markets with the most ${words} in 24 hours.`}
          card={(row) => (
            <PhoneCard
              head={
                <>
                  <span className="mono shrink-0 text-text-secondary">{rows.indexOf(row) + 1}</span>
                  <MarketLink market={row} className="min-w-0 truncate" title={row.title}>
                    {row.title}
                  </MarketLink>
                  <span className="mono shrink-0 self-start text-text-secondary">{rows.indexOf(row) + 1}</span>
                  {/* Whole: a phone has no tip to hold what a cut would hide. */}
                  <span className="min-w-0 break-words">{row.title}</span>
                </>
              }
              values={[
                <CardValue key="c" label="Contracts, 24h" value={contractsCell(row)} />,
                <CardValue key="k" label="Collateral, USDC" value={collateralCell(row)} />,
                <CardValue key="t" label="Closes, UTC" value={<ClosesCell row={row} readAt={readAt} />} />,
              ]}
            />
          )}
        />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption={`The ten markets with the most ${words} in 24 hours`} columns={columns} rows={rows} rowId={(row) => `${row.kind}-${row.id}`} rowHeight={38} rowTip={tip} captureRows={10} emptyLabel="No market is traded" />
        </div>
      )}
    </Panel>
  );
}
