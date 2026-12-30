"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { ExposurePositions, TradersExposure } from "@/services/traders";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { AddressCell } from "../../shared/AddressCell";
import { countText, pctText, signedUsdText, usdText } from "../../shared/labels";
import { Twin, useTwin } from "../../shared/Twin";
import { foldSides, LIST_HEIGHT, walletBooks, type WalletBook } from "../model";
import type { ExposureRead } from "../read";
import { SidesMirror } from "./SidesMirror";

const pick = (answer: TradersExposure) => answer.positions;
const EXPECTED = ["hypedexer", "hyperliquid"] as const;
const isEmpty = (data: ExposurePositions) => data.rows.length === 0;
/** Wallets whose share the head gives, and rows the table opens on. */
const FEW = 5;
const FIRST_ROWS = 11;

/** The phone keeps the address alone: the names are on the cards of the open positions, and a long one would push the figures out. */
const columnsFor = (phone: boolean): DataTableColumn<WalletBook>[] => [
  { id: "address", header: "Address", width: phone ? "minmax(104px,1fr)" : "minmax(120px,1.4fr)", cell: ({ wallet }) => <AddressCell address={wallet.address} name={wallet.name} vault={phone ? null : wallet.vault} showName={!phone} /> },
  { id: "long", header: "Long", width: "72px", numeric: true, cell: (row) => usdText(row.long), sortValue: (row) => row.long },
  { id: "short", header: "Short", width: "72px", numeric: true, cell: (row) => usdText(row.short), sortValue: (row) => row.short },
  { id: "result", header: "Unrealized", width: "84px", numeric: true, cell: (row) => (row.result === null ? <NoData reason="Hyperliquid gives no result for these positions" /> : <span className={row.result > 0 ? "text-up" : row.result < 0 ? "text-down" : undefined}>{signedUsdText(row.result)}</span>), sortValue: (row) => row.result },
  { id: "positions", header: "Positions", width: "64px", numeric: true, cell: (row) => countText(row.positions), sortValue: (row) => row.positions },
  { id: "largest", header: "Largest in", width: "72px", cell: (row) => <span className="mono">{row.largest}</span> },
];

/**
 * Is this a crowd, or five wallets: the value each read wallet holds long and short, all its markets together, the ten
 * largest and the others as one line. In Tables, every wallet with its open result. One wallet can make the total of a side.
 */
export function WalletsPanel({ read }: { read: ExposureRead }) {
  const form = useTwin("chart");
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const positions = read.data?.positions.data ?? null;
  const books = useMemo(() => (positions ? walletBooks(positions) : []), [positions]);
  const lines = useMemo(() => foldSides(books.map(({ wallet, positions: count, long, short }) => ({ id: wallet.address, label: wallet.name ?? truncateAddress(wallet.address), count, long, short })), "wallets"), [books]);
  const value = books.reduce((sum, row) => sum + row.long + row.short, 0);
  const few = books.slice(0, FEW).reduce((sum, row) => sum + row.long + row.short, 0);

  return (
    <Panel
      id="traders-exposure-wallets"
      title={form === "chart" ? "Is this a crowd, or five wallets?" : "Exposure by wallet"}
      suffix="top traders, native"
      capture={{ filename: "traders-exposure-wallets" }}
      figures={
        books.length > 0 && (
          <Figures>
            <Figure label={`The ${FEW} largest wallets`} value={pctText(value > 0 ? few / value : null)} sub="of the value read" />
            <Figure label="Wallets with a position" size="sm" value={countText(books.length)} />
            <Figure label="Mostly short" size="sm" value={countText(books.filter((row) => row.short > row.long).length)} sub="wallets" />
          </Figures>
        )
      }
      legend={<Legend items={form === "chart" ? [{ label: "Short", tone: "down" }, { label: "Long", tone: "up" }, { label: "All markets of a wallet together, one scale" }] : [{ label: "All markets of a wallet together" }, { label: "Unrealized: since each entry" }]} />}
      emptyLabel="No position is open"
      skeletonSize={10}
      reserveHeight={LIST_HEIGHT}
      {...state}
    >
      {books.length > 0 && (
        <Twin
          form={form}
          chart={
            <ChartFill height={LIST_HEIGHT}>
              {(height) => <SidesMirror lines={lines} head="Wallet" caption="Value held long and short by each read wallet" height={height} name={(line) => (line.id === "others" ? <span className="text-text-secondary">{line.label}</span> : <AddressCell address={line.id} name={null} vault={null} />)} />}
            </ChartFill>
          }
          table={<DataTable caption="The open positions of each read wallet, together" columns={columnsFor(phone)} rows={books} rowId={({ wallet }) => wallet.address} rowHeight={32} pageSize={FIRST_ROWS} phoneColumns={["address", "long", "short"]} />}
        />
      )}
    </Panel>
  );
}
