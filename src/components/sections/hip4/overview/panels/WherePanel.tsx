"use client";

import { useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4ByCategory, Hip4CategoryRow, Hip4DeployerRow, Hip4Overview } from "@/services/hip4";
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
      {row.note !== null && <span data-capture-hide className="truncate text-[12px] leading-4 text-text-secondary">{row.note}</span>}
    </span>
  );
}

/** One grouped table: the open markets by category or by deployer, as a table on a desktop and as cards on a phone. */
function GroupTable({ rows, view, phone }: { rows: readonly GroupRow[]; view: WhereView; phone: boolean }) {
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

  if (phone) {
    return (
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
    );
  }
  return (
    <div ref={boxRef} className="min-w-0">
      <DataTable caption={`Open markets by ${noun}`} columns={columns} rows={rows} rowId={(row) => row.id} rowHeight={38} rowTip={tip} captureRows={8} emptyLabel={`No ${noun} to list`} />
    </div>
  );
}

/**
 * Where the open markets sit: by category (what the market is about), then by deployer (who created it), both in view. The
 * two tables come with the same answer; they used to share one table behind a switch, which left the panel shorter than
 * Closing soon beside it with only a few categories to list. A deployer name is plain text: its page does not exist yet.
 * `protocol` is the protocol's own recurring markets and a name the registry does not list says so. A column that is
 * unknown on every row folds away; no table scrolls sideways on a desktop width. When the deployers alone are not read,
 * their table is one line with the reason.
 */
export function WherePanel({ read }: { read: Hip4Read }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, (answer: Hip4Overview) => answer.byCategory, { expected: EXPECTED, isEmpty: (data: Hip4ByCategory) => data.rows.length === 0 });
  const categories = useMemo<GroupRow[]>(() => (read.data?.byCategory.data?.rows ?? []).map(categoryRow), [read.data]);
  const deployerBlock = read.data?.byDeployer ?? null;
  const deployers = useMemo<GroupRow[]>(() => (deployerBlock?.data?.rows ?? []).map(deployerRow), [deployerBlock]);

  const mostContracts = leader(categories, (row) => row.contracts24h);
  const mostMarkets = leader(categories, (row) => row.marketsOpen);
  const topDeployer = leader(deployers, (row) => row.contracts24h);
  const traded = (row: GroupRow | null): row is GroupRow => row !== null && row.contracts24h !== null && row.contracts24h > 0;

  const claim = traded(mostContracts) && mostContracts.shareOfContracts !== null ? `${mostContracts.name} holds ${pctText(mostContracts.shareOfContracts)} of the contracts traded in 24 hours, by category.` : undefined;

  return (
    <Panel
      id="hip4-where"
      title="Where"
      suffix="by category and deployer"
      capture={{ filename: "hip4-where", claim }}
      figures={
        categories.length > 0 && (
          <Figures>
            <Figure label="Most contracts" word value={traded(mostContracts) ? mostContracts.name : <NoData reason={REASON.contracts} />} sub={traded(mostContracts) && mostContracts.shareOfContracts !== null ? `${pctText(mostContracts.shareOfContracts)} of contracts` : undefined} />
            <Figure label="Most markets" size="sm" word value={mostMarkets ? mostMarkets.name : ""} sub={mostMarkets ? `${formatCount(mostMarkets.marketsOpen)} markets` : undefined} />
            {traded(topDeployer) && <Figure label="Top deployer" size="sm" word value={<span className="mono">{topDeployer.name}</span>} sub={topDeployer.shareOfContracts !== null ? `${pctText(topDeployer.shareOfContracts)} of contracts` : undefined} />}
          </Figures>
        )
      }
      emptyLabel="No category to list"
      skeletonSize={5}
      reserveHeight={240}
      {...state}
    >
      <div className="flex min-w-0 flex-col gap-4">
        <GroupTable rows={categories} view="category" phone={phone} />
        {deployers.length > 0 ? (
          <GroupTable rows={deployers} view="deployer" phone={phone} />
        ) : (
          deployerBlock !== null && <p className="text-[12px] text-text-secondary">The deployers are not read in this answer.</p>
        )}
      </div>
    </Panel>
  );
}
