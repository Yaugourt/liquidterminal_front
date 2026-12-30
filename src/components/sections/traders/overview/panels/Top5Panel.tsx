"use client";

import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { Top5Row, TradersOverview, TradersTop5 } from "@/services/traders";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { AddressCell } from "../../shared/AddressCell";
import { countText, signedUsdText, stampText, usdText, vaultsMissing } from "../../shared/labels";
import type { TradersRead } from "../read";

const pick = (answer: TradersOverview) => answer.top5;
const EXPECTED = ["hypedexer", "hyperliquid"] as const;
const isEmpty = (data: TradersTop5) => data.rows.length === 0;

/** Kept when a third of the page is too narrow: who, and how much. */
const KEPT = ["address", "net"] as const;

const COLUMNS: DataTableColumn<Top5Row>[] = [
  { id: "rank", header: "#", width: "24px", numeric: true, cell: (row) => String(row.rank) },
  { id: "address", header: "Address", width: "minmax(104px,1.6fr)", cell: (row) => <AddressCell address={row.address} name={row.name} vault={row.vault} narrow /> },
  { id: "net", header: "Net", width: "76px", numeric: true, cell: (row) => <span className={row.net >= 0 ? "text-up" : "text-down"}>{signedUsdText(row.net)}</span> },
  { id: "volume", header: "Volume", width: "72px", numeric: true, cell: (row) => usdText(row.volume) },
  { id: "trades", header: "Trades", width: "64px", numeric: true, cell: (row) => countText(row.fills) },
];

/**
 * The first five of the data source's 7 day ranking by net result (realized result minus fees). A door to the
 * Leaderboard, not a hall of fame. "Trades" are executions (fills); the closed round trips, which the source also
 * counts, are in the tip with their own name. The address is the link to the wallet tracker.
 */
export function Top5Panel({ read }: { read: TradersRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.top5 ?? null;
  const data = block?.data ?? null;
  const rows = data?.rows ?? [];
  const named = rows.some((row) => row.name !== null);

  const tip = (row: Top5Row) => (
    <>
      <TipTitle>{row.address}</TipTitle>
      <TipLine>
        <TipFigure label="Realized" value={signedUsdText(row.realized)} />
        <TipFigure label={row.fees < 0 ? "Fee rebates" : "Fees"} value={usdText(Math.abs(row.fees))} />
      </TipLine>
      <TipLine>
        <TipFigure label="Trades (fills)" value={countText(row.fills)} />
        <TipFigure label="Round trips closed" value={countText(row.roundTrips)} />
      </TipLine>
    </>
  );

  return (
    <Panel
      id="traders-top5"
      title="Top 5"
      suffix="net result, 7d"
      capture={{ filename: "traders-top5" }}
      legend={
        <Legend
          items={[
            ...(data?.rankedAt ? [{ label: `Ranking of ${stampText(data.rankedAt)}` }] : []),
            { label: "Trades: executions in 7 days" },
            ...(named ? [{ label: "Names: set by the holder, Hyperliquid ranking file" }] : []),
            ...(block && vaultsMissing(block.reasons) ? [{ label: "Vault marks not read" }] : []),
          ]}
        />
      }
      door={{ label: "Leaderboard", href: "/traders/leaderboard" }}
      emptyLabel="No address is ranked"
      skeletonSize={5}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => row.address}
          title="Top 5, net result, 7d"
          description="The first five of the 7 day ranking by net result."
          card={(row) => (
            <PhoneCard
              head={
                <>
                  <span className="mono shrink-0 text-text-secondary">{row.rank}</span>
                  <AddressCell address={row.address} name={row.name} vault={row.vault} />
                </>
              }
              values={[<CardValue key="n" label="Net" value={signedUsdText(row.net)} />, <CardValue key="v" label="Volume" value={usdText(row.volume)} />, <CardValue key="t" label="Trades" value={countText(row.fills)} />]}
            />
          )}
        />
      ) : (
        <DataTable caption="The first five addresses of the 7 day ranking by net result" columns={COLUMNS} rows={rows} rowId={(row) => row.address} rowHeight={32} rowTip={tip} phoneColumns={KEPT} />
      )}
    </Panel>
  );
}

/** The phone summary of the panel. */
export const top5Summary = (data: TradersTop5 | null) => (data && data.rows[0] ? `First ${truncateAddress(data.rows[0].address)}, ${signedUsdText(data.rows[0].net)}` : "The first five of the 7 day ranking");
