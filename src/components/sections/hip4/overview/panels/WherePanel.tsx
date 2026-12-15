"use client";

import { useMemo, useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4ByCategory, Hip4ByDeployer, Hip4CategoryRow, Hip4DeployerRow, Hip4Overview } from "@/services/hip4";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { pctText } from "../../../hip3/shared/labels";
import { categoryText, contractsText, deployerNote, feeScaleText, REASON } from "../../shared/labels";
import { columnEmpty, leader, type WhereView } from "../model";
import type { Hip4Read } from "../read";

const EXPECTED = ["hyperliquid"] as const;
const OPTIONS: ReadonlyArray<{ value: WhereView; label: string }> = [
  { value: "category", label: "Category" },
  { value: "deployer", label: "Deployer" },
];

/** One row of the table, whichever view it is: the name, a note under it when there is one, and the sums of the group. */
interface GroupRow {
  id: string;
  name: string;
  /** A deployer name is a name (mono); a category is a word. */
  mono: boolean;
  note: string | null;
  marketsOpen: number;
  outcomesOpen: number;
  contracts24h: number | null;
  shareOfContracts: number | null;
  /** Set on a deployer row: the fee scale column exists. */
  deployer: Hip4DeployerRow | null;
}

const categoryRow = (row: Hip4CategoryRow): GroupRow => ({ id: row.category, name: categoryText(row.category), mono: false, note: null, marketsOpen: row.marketsOpen, outcomesOpen: row.outcomesOpen, contracts24h: row.contracts24h, shareOfContracts: row.shareOfContracts, deployer: null });
const deployerRow = (row: Hip4DeployerRow): GroupRow => ({ id: row.deployer, name: row.deployer, mono: true, note: deployerNote(row), marketsOpen: row.marketsOpen, outcomesOpen: row.outcomesOpen, contracts24h: row.contracts24h, shareOfContracts: row.shareOfContracts, deployer: row });

const contractsCell = (row: GroupRow) => (row.contracts24h === null ? <NoData reason={REASON.contracts} /> : contractsText(row.contracts24h));
const shareCell = (row: GroupRow) => (row.shareOfContracts === null ? <NoData reason={REASON.share} /> : pctText(row.shareOfContracts));
const feeScaleCell = (row: GroupRow) => {
  const text = row.deployer?.feeScale ? feeScaleText(row.deployer.feeScale) : null;
  return text === null ? <NoData reason={REASON.feeScale} /> : text;
};

function NameCell({ row }: { row: GroupRow }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className={row.mono ? "mono truncate leading-[18px]" : "truncate leading-[18px]"}>{row.name}</span>
      {row.note !== null && <span className="truncate text-[12px] leading-4 text-text-secondary">{row.note}</span>}
    </span>
  );
}

/**
 * Where the open markets sit, in one table with a switch: by category (what the market is about) or by deployer (who
 * created it). Both come with the answer, so the switch reads nothing. A deployer name is plain text: its page does not
 * exist yet. `protocol` is the protocol's own recurring markets and a name the registry does not list says so. A column
 * that is unknown on every row folds away; the table never scrolls sideways on a desktop width.
 */
export function WherePanel({ read }: { read: Hip4Read }) {
  const phone = useIsPhone();
  const [view, setView] = useState<WhereView>("category");
  const categoryState = useBlockPanel(read, (answer: Hip4Overview) => answer.byCategory, { expected: EXPECTED, isEmpty: (data: Hip4ByCategory) => data.rows.length === 0 });
  const deployerState = useBlockPanel(read, (answer: Hip4Overview) => answer.byDeployer, { expected: EXPECTED, isEmpty: (data: Hip4ByDeployer) => data.rows.length === 0 });
  const state = view === "category" ? categoryState : deployerState;
  const rows = useMemo<GroupRow[]>(() => {
    if (!read.data) return [];
    return view === "category" ? (read.data.byCategory.data?.rows ?? []).map(categoryRow) : (read.data.byDeployer.data?.rows ?? []).map(deployerRow);
  }, [read.data, view]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const noun = view === "category" ? "category" : "deployer";

  const columns = useMemo(() => {
    const noContracts = columnEmpty(rows, (row) => row.contracts24h);
    const noShare = columnEmpty(rows, (row) => row.shareOfContracts);
    const noFee = columnEmpty(rows, (row) => (row.deployer?.feeScale ? feeScaleText(row.deployer.feeScale) : null));
    const list: Array<FitColumn<GroupRow> | false> = [
      { id: "name", header: view === "category" ? "Category" : "Deployer", width: track(view === "deployer" ? 230 : 150, true), need: view === "deployer" ? 230 : 150, fold: 0, cell: (row) => <NameCell row={row} /> },
      { id: "markets", header: "Markets", width: track(68), need: 68, fold: 0, numeric: true, cell: (row) => formatCount(row.marketsOpen) },
      { id: "outcomes", header: "Outcomes", width: track(76), need: 76, fold: 3, numeric: true, cell: (row) => formatCount(row.outcomesOpen) },
      !noContracts && { id: "contracts", header: "Contracts, 24h", width: track(112), need: 112, fold: 0, numeric: true, cell: contractsCell },
      !noShare && { id: "share", header: "Share", width: track(64), need: 64, fold: 1, numeric: true, cell: shareCell },
      view === "deployer" && !noFee && { id: "fee", header: "Fee scale", width: track(84), need: 84, fold: 2, numeric: true, cell: feeScaleCell },
    ];
    return fitColumns(list.filter((column): column is FitColumn<GroupRow> => column !== false), phone ? 0 : boxWidth);
  }, [rows, view, phone, boxWidth]);

  const mostContracts = leader(rows, (row) => row.contracts24h);
  const mostMarkets = leader(rows, (row) => row.marketsOpen);
  const nameOf = (row: GroupRow) => (row.mono ? <span className="mono">{row.name}</span> : row.name);

  const tip = (row: GroupRow) => (
    <>
      <TipTitle>{row.name}</TipTitle>
      <TipLine>
        <TipFigure label="Markets" value={formatCount(row.marketsOpen)} />
        <TipFigure label="Outcomes" value={formatCount(row.outcomesOpen)} />
      </TipLine>
      {row.contracts24h !== null && (
        <TipLine>
          <TipFigure label="Contracts, 24h" value={contractsText(row.contracts24h)} />
          {row.shareOfContracts !== null && <TipFigure label="Share" value={pctText(row.shareOfContracts)} />}
        </TipLine>
      )}
      {row.deployer?.feeScale && (
        <TipLine>
          <TipFigure label="Fee scale 1" value={`${formatCount(row.deployer.feeScale.atOne)} outcomes`} />
          <TipFigure label="No fee scale" value={`${formatCount(row.deployer.feeScale.absent)} outcomes`} />
        </TipLine>
      )}
      {row.note !== null && <TipLine>{row.note}</TipLine>}
    </>
  );

  const claim = mostContracts && mostContracts.shareOfContracts !== null && mostContracts.contracts24h !== null && mostContracts.contracts24h > 0 ? `${mostContracts.name} holds ${pctText(mostContracts.shareOfContracts)} of the contracts traded in 24 hours, by ${noun}.` : undefined;

  return (
    <Panel
      id="hip4-where"
      title="Where"
      suffix={`by ${noun}`}
      control={<PanelSegment label="Group by" options={OPTIONS} value={view} onChange={setView} />}
      capture={{ filename: "hip4-where", claim }}
      figures={
        rows.length > 0 && (
          <Figures>
            <Figure
              label="Most contracts"
              word
              value={mostContracts && mostContracts.contracts24h !== null && mostContracts.contracts24h > 0 ? nameOf(mostContracts) : <NoData reason={REASON.contracts} />}
              sub={mostContracts && mostContracts.shareOfContracts !== null && mostContracts.contracts24h !== null && mostContracts.contracts24h > 0 ? `${pctText(mostContracts.shareOfContracts)} of contracts` : undefined}
            />
            <Figure label="Most markets" size="sm" word value={mostMarkets ? nameOf(mostMarkets) : ""} sub={mostMarkets ? `${formatCount(mostMarkets.marketsOpen)} markets` : undefined} />
          </Figures>
        )
      }
      emptyLabel={`No ${noun} to list`}
      skeletonSize={5}
      reserveHeight={240}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => row.id}
          title={`Open markets by ${noun}`}
          description={`The open markets grouped by ${noun}.`}
          card={(row) => (
            <PhoneCard
              head={<NameCell row={row} />}
              values={[
                <CardValue key="m" label="Markets" value={formatCount(row.marketsOpen)} />,
                <CardValue key="c" label="Contracts, 24h" value={contractsCell(row)} />,
                <CardValue key="s" label="Share" value={shareCell(row)} />,
              ]}
            />
          )}
        />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption={`Open markets by ${noun}`} columns={columns} rows={rows} rowId={(row) => row.id} rowHeight={38} rowTip={tip} captureRows={8} emptyLabel={`No ${noun} to list`} />
        </div>
      )}
    </Panel>
  );
}
