"use client";

import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { SpotOverview, SpotQuoteRow } from "@/services/spot";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { stack } from "../../../hip4/shared/cells";
import { priceAgainstUsdc, shareText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { quoteTotals } from "../model";
import type { SpotRead } from "../read";
import { TokenLink } from "../../shared/TokenLink";

const pick = (answer: SpotOverview) => answer.quotes;
const EXPECTED = ["hyperliquid"] as const;

const shareCell = (row: SpotQuoteRow) => (row.share === null ? <NoData reason="There is no volume to take a share of" /> : shareText(row.share));
const tradingText = (row: SpotQuoteRow) => `${formatCount(row.activePairs)} trading`;

function QuoteName({ row }: { row: SpotQuoteRow }) {
  return (
    <span className={stack(false)}>
      <TokenLink token={row.token} className="truncate leading-[18px]" />
      <span className="truncate text-[12px] leading-4 text-text-secondary">{priceAgainstUsdc(row)}</span>
    </span>
  );
}

/** Two lines in a row need more than the 38 px the table of the kit gives: 6 px over and under them. An image keeps the row of the kit. */
const ROOMY_ROWS = "[&_[role=cell]]:!h-[46px] [[data-capture-frame]_&_[role=cell]]:!h-[var(--rh)]";

const columns: DataTableColumn<SpotQuoteRow>[] = [
  { id: "quote", header: "Quote", width: "minmax(92px,1fr)", cell: (row) => <QuoteName row={row} /> },
  {
    id: "pairs",
    header: "Pairs",
    width: "minmax(64px,auto)",
    numeric: true,
    cell: (row) => (
      <span className={stack(true)}>
        <span className="leading-[18px]">{formatCount(row.pairs)}</span>
        <span className="font-sans text-[12px] leading-4 text-text-secondary">{tradingText(row)}</span>
      </span>
    ),
  },
  { id: "volume", header: "Volume", width: "minmax(64px,auto)", numeric: true, cell: (row) => formatUsdFigure(row.volume24h) },
  { id: "share", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: shareCell },
];

const quoteTip = (row: SpotQuoteRow) => (
  <>
    <TipTitle>{row.token.name}</TipTitle>
    <TipLine>
      <TipFigure label="Pairs" value={formatCount(row.pairs)} />
      <TipFigure label="Trading" value={formatCount(row.activePairs)} />
      <TipFigure label="Volume, 24h" value={formatUsdFigure(row.volume24h)} />
    </TipLine>
  </>
);

/** The tokens the spot pairs are quoted in, the largest first, and the price each volume is converted at. */
export function QuotesPanel({ read }: { read: SpotRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const block = read.data?.quotes ?? null;
  const data = block?.data ?? null;
  const rows = data?.rows ?? [];
  const totals = quoteTotals(rows);
  const note = block ? blockNote(block) : null;
  const main = rows[0];
  const claim = main && main.share !== null ? `${shareText(main.share)} of the spot volume is quoted in ${main.token.name}.` : undefined;

  return (
    <Panel
      id="spot-quotes"
      title="Quote assets"
      suffix="24h"
      capture={{ filename: "spot-quote-assets", claim }}
      figures={
        main && (
          <Figures>
            <Figure label={main.token.name} value={shareCell(main)} sub="of spot volume" />
            {rows.length > 1 && <Figure label="Other quotes" size="sm" value={formatUsdFigure(totals.others)} sub={`${formatCount(rows.length - 1)} ${rows.length === 2 ? "token" : "tokens"}`} />}
          </Figures>
        )
      }
      legend={
        <Legend
          className="!whitespace-normal"
          items={[
            { label: "Volume in dollars at the price shown" },
            ...(data && data.unpricedPairs > 0 ? [{ label: `Left out, quote without a price against USDC: ${formatCount(data.unpricedPairs)} ${data.unpricedPairs === 1 ? "pair" : "pairs"}` }] : []),
            ...(note ? [{ label: note }] : []),
          ]}
        />
      }
      skeletonSize={3}
      reserveHeight={180}
      emptyLabel="No quote asset"
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => String(row.token.index)}
          title="Quote assets"
          description="The tokens the spot pairs are quoted in."
          card={(row) => (
            <PhoneCard
              head={
                <>
                  <TokenLink token={row.token} className="shrink-0" />
                  <span className="min-w-0 truncate text-[12px] text-text-secondary">{priceAgainstUsdc(row)}</span>
                </>
              }
              values={[
                <CardValue key="p" label="Pairs, trading" value={`${formatCount(row.pairs)}, ${formatCount(row.activePairs)}`} />,
                <CardValue key="v" label="Volume" value={formatUsdFigure(row.volume24h)} />,
                <CardValue key="s" label="Share" value={shareCell(row)} />,
              ]}
            />
          )}
        />
      ) : (
        <div className={ROOMY_ROWS}>
          <DataTable caption="The quote assets of the spot market" columns={columns} rows={rows} rowId={(row) => String(row.token.index)} rowHeight={38} rowTip={quoteTip} emptyLabel="No quote asset" />
        </div>
      )}
    </Panel>
  );
}
