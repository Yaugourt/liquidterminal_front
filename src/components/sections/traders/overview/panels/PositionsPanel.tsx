"use client";

import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import type { PositionRow, TradersOverview, TradersPositions } from "@/services/traders";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { AddressCell } from "../../shared/AddressCell";
import { countText, usdText, vaultsMissing } from "../../shared/labels";
import type { TradersRead } from "../read";

const pick = (answer: TradersOverview) => answer.positions;
const EXPECTED = ["hypedexer", "hyperliquid"] as const;
const isEmpty = (data: TradersPositions) => data.rows.length === 0;

const sideText = (row: PositionRow) => (row.side === "long" ? "Long" : "Short");
const rowId = (row: PositionRow) => `${row.address}-${row.coin}`;

const COLUMNS: DataTableColumn<PositionRow>[] = [
  { id: "address", header: "Address", width: "minmax(120px,1.6fr)", cell: (row) => <AddressCell address={row.address} name={row.name} vault={row.vault} /> },
  { id: "coin", header: "Market", width: "64px", cell: (row) => <span className="mono">{row.coin}</span> },
  { id: "side", header: "Side", width: "48px", cell: (row) => <span className={row.side === "long" ? "text-up" : "text-down"}>{sideText(row)}</span> },
  { id: "value", header: "Value", width: "72px", numeric: true, cell: (row) => usdText(row.value) },
];

/**
 * The largest open positions among the wallets of the positioning cohort (up to 80 addresses picked from the 24 hour
 * lists): "Top traders", never the market. The copy keeps three positions a wallet, so the list stops before any row a
 * hidden position could outrank: it may be shorter than five, never wrong.
 */
export function PositionsPanel({ read }: { read: TradersRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.positions ?? null;
  const data = block?.data ?? null;
  const rows = data?.rows ?? [];
  const named = rows.some((row) => row.name !== null);

  return (
    <Panel
      id="traders-positions"
      title="Largest positions"
      suffix={data ? `among ${countText(data.addressesRead)} read addresses` : "among the read addresses"}
      capture={{ filename: "traders-positions" }}
      figures={
        data && (
          <Figures>
            <Figure label="Open positions" value={countText(data.positionsOpen)} sub={`of ${countText(data.addressesRead)} addresses read, ${countText(data.cohortSize)} picked`} />
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            { label: "Top traders: picked from the 24h lists, not the market" },
            { label: "Native perpetuals only" },
            ...(named ? [{ label: "Names: set by the holder, Hyperliquid ranking file" }] : []),
            ...(data && rows.length < 5 && data.positionsOpen > rows.length ? [{ label: "Under five: a larger position may not be in the copy" }] : []),
            ...(block && vaultsMissing(block.reasons) ? [{ label: "Vault marks not read" }] : []),
          ]}
        />
      }
      door={{ label: "Exposure", href: "/traders/exposure", off: true }}
      emptyLabel="No open position among the read addresses"
      skeletonSize={5}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={rowId}
          title="Largest positions"
          description="The largest open positions among the read addresses."
          card={(row) => (
            <PhoneCard
              head={<AddressCell address={row.address} name={row.name} vault={row.vault} />}
              values={[<CardValue key="m" label="Market" value={row.coin} />, <CardValue key="s" label="Side" value={sideText(row)} />, <CardValue key="v" label="Value" value={usdText(row.value)} />]}
            />
          )}
        />
      ) : (
        <DataTable caption="The largest open positions among the read addresses" columns={COLUMNS} rows={rows} rowId={rowId} rowHeight={32} />
      )}
    </Panel>
  );
}
