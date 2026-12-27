"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { SpotTokenPage, SpotTokenQuoteOf } from "@/services/spot";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { PhoneCards, PhoneCard, CardValue } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { spotDoor } from "../../shared/doors";
import { shareText, volumeText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { TokenLink } from "../../shared/TokenLink";

const pick = (page: SpotTokenPage) => page.quoteOf;
const EXPECTED = ["hyperliquid"] as const;

type Row = SpotTokenQuoteOf["rows"][number];

const volumeCell = (row: Row) => (row.volume24h === null ? <NoData reason="The volume of this pair is not read" /> : volumeText(row.volume24h));
const shareCell = (row: Row) => (row.share === null ? <NoData reason="There is no volume to take a share of" /> : shareText(row.share));
const pairCell = (row: Row) => (
  <span className="truncate" title={row.name}>
    <TokenLink token={row.base} />/{row.quote.name}
  </span>
);

const columns: DataTableColumn<Row>[] = [
  { id: "pair", header: "Pair", width: "minmax(0,1fr)", cell: pairCell },
  { id: "volume", header: "Volume, 24h", width: "minmax(96px,auto)", numeric: true, cell: volumeCell },
  { id: "share", header: "Share", width: "minmax(64px,auto)", numeric: true, cell: shareCell },
];

/** The pairs the token is the quote of, those with the most volume. */
export function QuoteOfPanel({ read, unit }: { read: ReadState<SpotTokenPage>; unit: string }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.pairs === 0 });
  const block = read.data?.quoteOf ?? null;
  const data = block?.data ?? null;
  const rows = useMemo(() => data?.rows ?? [], [data]);
  const note = block ? blockNote(block) : null;

  return (
    <Panel
      id="spot-token-quote-of"
      title={`Pairs quoted in ${unit}`}
      suffix={data ? `${formatCount(data.pairs)} ${data.pairs === 1 ? "pair" : "pairs"}` : undefined}
      capture={{ filename: "spot-token-quote-of", claim: data ? `${formatCount(data.pairs)} spot pairs are quoted in ${unit}.` : undefined }}
      figures={
        data && (
          <Figures>
            <Figure label="Volume, 24h" value={formatUsdFigure(data.volume24h)} sub="of those pairs" />
            <Figure label="Traded in 24h" size="sm" value={formatCount(data.traded)} sub={`of ${formatCount(data.pairs)} pairs`} />
          </Figures>
        )
      }
      legend={data && <Legend className="!whitespace-normal" items={[{ label: `The ${formatCount(rows.length)} with the most volume` }, ...(note ? [{ label: note }] : [])]} />}
      door={spotDoor("Markets")}
      skeletonSize={6}
      reserveHeight={220}
      emptyLabel="Quote of no pair"
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => row.coin}
          title={`Pairs quoted in ${unit}`}
          description="The pairs with the most volume."
          card={(row) => (
            <PhoneCard head={pairCell(row)} values={[<CardValue key="v" label="Volume, 24h" value={volumeCell(row)} />, <CardValue key="s" label="Share" value={shareCell(row)} />]} />
          )}
        />
      ) : (
        <DataTable caption={`Pairs quoted in ${unit}`} columns={columns} rows={rows} rowId={(row) => row.coin} rowHeight={32} emptyLabel="Quote of no pair" />
      )}
    </Panel>
  );
}
