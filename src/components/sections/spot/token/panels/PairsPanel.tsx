"use client";

import { useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import type { SpotTokenPage, SpotTokenPair } from "@/services/spot";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { PhoneCards, PhoneCard, CardValue } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { spreadCell } from "../../shared/book-cells";
import { BridgeMark, Missing, Tag } from "../../shared/cells";
import { spotDoor } from "../../shared/doors";
import { PAIR_PRICE_REASON, PAIR_VOLUME_REASON } from "../../shared/figure-reasons";
import { priceText, readSpanText, shareText, volumeText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { TokenLink } from "../../shared/TokenLink";

const pick = (page: SpotTokenPage) => page.pairs;
const EXPECTED = ["hyperliquid"] as const;

const priceCell = (row: SpotTokenPair) => {
  if (row.price !== null) return priceText(row.price);
  const reason = PAIR_PRICE_REASON[row.priceReason ?? "no_context"];
  return <Missing word={reason.short} reason={reason.long} />;
};
const volumeCell = (row: SpotTokenPair) => {
  if (row.volume24h !== null) return volumeText(row.volume24h);
  const reason = PAIR_VOLUME_REASON[row.volumeReason ?? "no_context"];
  return <Missing word={reason.short} reason={reason.long} />;
};
const shareCell = (row: SpotTokenPair) => (row.shareOfToken === null ? <NoData reason="There is no volume to take a share of" /> : shareText(row.shareOfToken));

export interface PairsPanelProps {
  read: ReadState<SpotTokenPage>;
  /** The coin of the pair the page shows: its row is set apart. */
  shown: string | null;
  bridged: boolean;
}

/** The pairs the token is the base of, the most traded first, the thin ones marked. */
export function PairsPanel({ read, shown, bridged }: PairsPanelProps) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const block = read.data?.pairs ?? null;
  const rules = block?.data?.rules ?? null;
  const rows = useMemo(() => block?.data?.rows ?? [], [block]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const note = block ? blockNote(block) : null;
  const bookTimes = rows.flatMap((row) => row.book.readAt ?? []);
  const thinTitle = rules ? `Under ${shareText(rules.thinShare)} of the token's volume or under ${formatUsdFigure(rules.thinVolumeUsd)} in 24 hours` : "";

  const pairName = (row: SpotTokenPair) => (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className={cn("truncate", row.coin === shown ? "font-semibold" : "text-text-secondary")} title={`${row.name}, named ${row.coin} by Hyperliquid${row.coin === shown ? ", the pair shown" : ""}`}>
        {row.base.name}/<TokenLink token={row.quote} />
      </span>
      {bridged && <BridgeMark />}
      {row.thin === true && <Tag title={thinTitle}>thin</Tag>}
    </span>
  );

  const columns = useMemo(() => {
    const list: Array<FitColumn<SpotTokenPair>> = [
      { id: "pair", header: "Pair", width: track(132, true), need: 132, fold: 0, cell: pairName },
      { id: "price", header: "Price", width: track(96), need: 96, fold: 1, numeric: true, cell: priceCell },
      { id: "volume", header: "Volume, 24h", width: track(96), need: 96, fold: 0, numeric: true, cell: volumeCell },
      { id: "share", header: "Share", width: track(64), need: 64, fold: 2, numeric: true, cell: shareCell },
      { id: "spread", header: "Spread, bp", width: track(112), need: 112, fold: 3, numeric: true, cell: (row) => spreadCell(row.book) },
    ];
    return fitColumns(list, phone ? 0 : boxWidth);
    // `pairName` reads only what is in this list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone, boxWidth, shown, bridged, thinTitle]);

  const main = rows[0];
  const claim = main && main.shareOfToken !== null ? `${main.name} carries ${shareText(main.shareOfToken)} of the spot volume of ${main.base.name}.` : undefined;

  return (
    <Panel
      id="spot-token-pairs"
      title="Pairs"
      suffix={rows.length > 0 ? `${formatCount(rows.length)} pairs, by volume` : "by volume"}
      capture={{ filename: "spot-token-pairs", claim }}
      legend={
        <Legend
          className="!whitespace-normal"
          items={[
            ...(rules ? [{ label: `Thin: under ${shareText(rules.thinShare)} of the volume or ${formatUsdFigure(rules.thinVolumeUsd)} in 24h` }] : []),
            ...(bookTimes.length > 0 ? [{ label: `Books read ${readSpanText(Math.min(...bookTimes), Math.max(...bookTimes))}` }] : []),
            ...(note ? [{ label: note }] : []),
          ]}
        />
      }
      door={spotDoor("Markets")}
      skeletonSize={3}
      reserveHeight={130}
      emptyLabel="Base of no pair"
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => row.coin}
          title="Pairs"
          description="The pairs of the token, by volume."
          card={(row) => (
            <PhoneCard
              head={pairName(row)}
              values={[
                <CardValue key="p" label="Price" value={priceCell(row)} />,
                <CardValue key="v" label="Volume, 24h" value={volumeCell(row)} />,
                <CardValue key="s" label="Spread, bp" value={spreadCell(row.book)} />,
              ]}
            />
          )}
        />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption="The pairs of the token" columns={columns} rows={rows} rowId={(row) => row.coin} rowHeight={32} emptyLabel="Base of no pair" />
        </div>
      )}
    </Panel>
  );
}
