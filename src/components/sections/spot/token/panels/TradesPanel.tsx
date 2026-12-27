"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { SpotTokenPage, SpotTokenPair, SpotTokenTrade } from "@/services/spot";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { blockNote } from "../../shared/reasons";
import { fixedPrice, pairSuffix, priceDecimals, sizeText, unitHead } from "../format";

const pick = (page: SpotTokenPage) => page.trades;
const EXPECTED = ["hyperliquid"] as const;
const NONE: SpotTokenTrade[] = [];
const ROW_HEIGHT = 32;

const clock = (at: number) => formatReadTime(at, "clock").replace(" UTC", "");
const stamp = (at: number) => formatReadTime(at, "stamp");

function sideCell(trade: SpotTokenTrade) {
  if (trade.side === null) return <NoData reason="The side of this trade is not given" />;
  return <span className={trade.side === "B" ? "text-up" : "text-down"}>{trade.side === "B" ? "Buy" : "Sell"}</span>;
}

/**
 * The latest trades of the pair shown, as the live fills gave them since the service started to listen. An empty list
 * means none since then; holes and a stopped listening are said. No total and no ratio: ten trades are a sample.
 */
export function TradesPanel({ read, pair }: { read: ReadState<SpotTokenPage>; pair: SpotTokenPair }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.trades ?? null;
  const data = block?.data ?? null;
  const rows = useMemo(() => data?.rows.find((entry) => entry.coin === pair.coin)?.trades ?? NONE, [data, pair.coin]);
  const unit = pair.base.name;
  const note = block ? blockNote(block) : null;

  const columns = useMemo(() => {
    const decimals = priceDecimals(rows.map((row) => row.px));
    const list: Array<DataTableColumn<SpotTokenTrade>> = [
      { id: "time", header: "Time, UTC", width: "minmax(72px,auto)", cell: (row) => <span className="mono" title={stamp(row.time)}>{clock(row.time)}</span> },
      { id: "side", header: "Side", width: "minmax(40px,auto)", cell: sideCell },
      { id: "price", header: unitHead("Price", pair.quote.name), width: "minmax(72px,1fr)", numeric: true, cell: (row) => fixedPrice(row.px, decimals) },
      { id: "size", header: unitHead("Size", unit), width: "minmax(72px,1fr)", numeric: true, cell: (row) => sizeText(row.sz) },
    ];
    if (!phone) {
      list.push({ id: "value", header: "Value", width: "minmax(64px,auto)", numeric: true, cell: (row) => (row.valueUsd === null ? <NoData reason="The quote token has no price in dollars" /> : formatUsdFigure(row.valueUsd)) });
    }
    return list;
  }, [rows, phone, unit, pair.quote.name]);

  const notListened = (data?.holes ?? []).map((hole) => ({ label: hole.to === null ? `Not listened since ${stamp(hole.from)}` : `Not listened ${stamp(hole.from)} to ${stamp(hole.to)}` }));

  return (
    <Panel
      id="spot-token-trades"
      title="Recent trades"
      suffix={data ? pairSuffix(pair.name, `the last ${data.perPair}`) : pair.name}
      capture={{ filename: "spot-token-trades", claim: `The latest trades of ${pair.name}.` }}
      legend={
        data && (
          <Legend
            className="!whitespace-normal"
            items={[
              { label: "Side of the taker" },
              { label: `Listened since ${stamp(data.since)}` },
              ...(data.listening ? [] : [{ label: "Not listening now: newer trades are missing" }]),
              ...notListened,
              ...(note ? [{ label: note }] : []),
            ]}
          />
        )
      }
      skeletonSize={10}
      reserveHeight={10 * ROW_HEIGHT + 28}
      {...state}
    >
      {rows.length > 0 ? (
        <DataTable caption={`The latest trades of ${pair.name}`} columns={columns} rows={rows} rowId={(row) => String(row.tid)} rowHeight={ROW_HEIGHT} />
      ) : (
        data && <p className="flex min-h-[96px] items-center justify-center text-center text-[13px] leading-5 text-text-secondary">{`No trade since ${stamp(data.since)}`}</p>
      )}
    </Panel>
  );
}
