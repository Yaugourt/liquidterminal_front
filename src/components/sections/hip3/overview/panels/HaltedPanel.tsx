"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip3HaltedRow, Hip3Overview } from "@/services/hip3";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { hip3Door } from "../../shared/doors";
import { collateralText, dateText } from "../../shared/labels";
import { dexTitle, HALTED_ROUTINE, haltedHas, haltedSinceNote, haltedSinceReasonText, settle } from "../model";
import type { Hip3Read } from "../read";

const pick = (answer: Hip3Overview) => settle(answer.halted, HALTED_ROUTINE);
const EXPECTED = ["hyperliquid", "liquidterminal"] as const;

const collateralCell = (row: Hip3HaltedRow) => {
  const { text, known } = collateralText(row.collateral);
  return row.collateral === null ? <NoData reason="The collateral of this DEX is not read" /> : known ? text : <span title="The name of this collateral token is not read">{text}</span>;
};

/** The DEXs with no tradable market. A halted DEX keeps its markets and its place: its volume and open interest are 0, as facts. */
export function HaltedPanel({ read }: { read: Hip3Read }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const rows = useMemo(() => read.data?.halted.data?.rows ?? [], [read.data]);
  const glance = read.data?.glance.data ?? null;
  const withSince = haltedHas(rows, "haltedSince");
  const withCreated = haltedHas(rows, "createdAt");
  const sinceNote = haltedSinceNote(rows);
  const total = glance ? glance.dexes.active + glance.dexes.halted : null;

  const columns = useMemo<DataTableColumn<Hip3HaltedRow>[]>(() => {
    const list: DataTableColumn<Hip3HaltedRow>[] = [
      { id: "dex", header: "DEX", width: "minmax(72px,1fr)", cell: (row) => <span title={dexTitle(row)} className="mono">{row.dex}</span> },
      { id: "markets", header: "Markets", width: "minmax(56px,auto)", numeric: true, cell: (row) => formatCount(row.marketsListed) },
      { id: "collateral", header: "Collateral", width: "minmax(72px,auto)", numeric: true, cell: collateralCell },
    ];
    if (withSince) {
      list.push({
        id: "since",
        header: "Halted since",
        width: "minmax(88px,auto)",
        numeric: true,
        cell: (row) => (row.haltedSince === null ? <NoData reason={haltedSinceReasonText(row.haltedSinceReason)} /> : dateText(row.haltedSince)),
      });
    }
    if (withCreated) {
      list.push({ id: "created", header: "Created", width: "minmax(88px,auto)", numeric: true, cell: (row) => (row.createdAt === null ? <NoData reason="No registration of this DEX with its settings is on record" /> : dateText(row.createdAt)) });
    }
    return list;
  }, [withSince, withCreated]);

  const tip = (row: Hip3HaltedRow) => (
    <>
      <TipTitle>{dexTitle(row)}</TipTitle>
      <TipLine>
        <TipFigure label="Markets listed" value={formatCount(row.marketsListed)} />
        <TipFigure label="Volume" value={row.volumeUsd === null ? "n/a" : formatCount(row.volumeUsd)} />
      </TipLine>
    </>
  );

  return (
    <Panel
      id="hip3-halted"
      title="Halted DEXs"
      figures={
        <Figures>
          <Figure label="Halted DEXs" value={formatCount(rows.length)} sub={total === null ? undefined : `of ${formatCount(total)}`} />
          <Figure label="Halted markets" size="sm" value={glance ? formatCount(glance.markets.halted) : <NoData reason="The market counts are not read" />} sub={glance ? `of ${formatCount(glance.markets.listed)} listed` : undefined} />
        </Figures>
      }
      legend={<Legend items={[{ label: "No tradable market: volume and open interest are 0" }, ...(sinceNote ? [{ label: sinceNote }] : [])]} />}
      door={hip3Door("DEXs")}
      capture={{ filename: "hip3-halted-dexs", claim: glance ? `${formatCount(rows.length)} of the ${formatCount(glance.dexes.active + glance.dexes.halted)} HIP-3 DEXs have no tradable market, ${formatCount(glance.markets.halted)} of ${formatCount(glance.markets.listed)} listed markets.` : undefined }}
      emptyLabel="No DEX is halted"
      skeletonSize={4}
      reserveHeight={180}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => row.dex}
          title="Halted DEXs"
          description="The HIP-3 DEXs with no tradable market."
          card={(row) => (
            <PhoneCard
              head={<span className="mono">{row.dex}</span>}
              values={[<CardValue key="m" label="Markets" value={formatCount(row.marketsListed)} />, <CardValue key="c" label="Collateral" value={collateralCell(row)} />, <CardValue key="d" label={withSince ? "Halted since" : "Created"} value={withSince ? (row.haltedSince === null ? <NoData reason={haltedSinceReasonText(row.haltedSinceReason)} /> : dateText(row.haltedSince)) : row.createdAt === null ? <NoData reason="No registration of this DEX with its settings is on record" /> : dateText(row.createdAt)} />]}
            />
          )}
        />
      ) : (
        <DataTable caption="Halted HIP-3 DEXs" columns={columns} rows={rows} rowId={(row) => row.dex} rowHeight={32} rowTip={tip} captureRows={8} emptyLabel="No DEX is halted" />
      )}
    </Panel>
  );
}
