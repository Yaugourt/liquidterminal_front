"use client";

import { useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { ExposurePositionRow, ExposurePositions, ExposureWallet, TradersExposure } from "@/services/traders";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { AddressCell } from "../../shared/AddressCell";
import { ChoiceSegment } from "../../shared/ChoiceSegment";
import { clockText, countText, pctText, signedUsdText, usdText, vaultsMissing } from "../../shared/labels";
import { distanceText, filterPositions, INDICATIVE_NOTE, POSITIONS_STEP, priceText, WHY_NO_PRICE, type SideFilter } from "../model";
import type { ExposureRead } from "../read";

const pick = (answer: TradersExposure) => answer.positions;
const EXPECTED = ["hypedexer", "hyperliquid"] as const;
const isEmpty = (data: ExposurePositions) => data.rows.length === 0;

const sideText = (row: ExposurePositionRow) => (row.side === "long" ? "Long" : "Short");
const sideClass = (row: ExposurePositionRow) => (row.side === "long" ? "text-up" : "text-down");
const rowKey = (row: ExposurePositionRow, data: ExposurePositions) => `${data.wallets[row.wallet]?.address ?? row.wallet}-${row.coin}`;

/** The distance cell: a percent, "> 100%" above, "Past mark", or a dash that says why there is none. */
function DistanceCell({ row }: { row: ExposurePositionRow }) {
  if (row.distance === null) return <NoData reason={WHY_NO_PRICE} />;
  const text = distanceText(row, pctText);
  const indicative = row.distance > 1 || row.margin === "cross";
  return <span title={indicative ? INDICATIVE_NOTE : undefined}>{text}</span>;
}

/**
 * Every open position of the read wallets, largest value first, paged by 20 in the browser. A wallet is shown by its
 * address (the link to the wallet tracker) with the name its holder set, when the form of a name allows it. A position
 * with no liquidation price shows a dash and the reason in the legend; a distance above 100% reads "> 100%".
 */
export function ExposurePositionsPanel({ read }: { read: ExposureRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.positions ?? null;
  const data = block?.data ?? null;
  const [side, setSide] = useState<SideFilter>("all");
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState(POSITIONS_STEP);
  const filtered = useMemo(() => (data ? filterPositions(data.rows, side, search) : []), [data, side, search]);
  if (!data) return <Panel id="traders-exposure-positions" title="Open positions" skeletonSize={10} {...state} />;

  const rows = filtered.slice(0, shown);
  const wallet = (row: ExposurePositionRow): ExposureWallet => data.wallets[row.wallet];
  const named = data.wallets.some((w) => w.name !== null);
  const oldest = data.wallets.reduce<number | null>((min, w) => (min === null || w.readAt < min ? w.readAt : min), null);
  const change = (next: () => void) => {
    next();
    setShown(POSITIONS_STEP);
  };

  const columns: DataTableColumn<ExposurePositionRow>[] = [
    { id: "wallet", header: "Wallet", width: "minmax(150px,1.8fr)", cell: (row) => <AddressCell address={wallet(row).address} name={wallet(row).name} vault={wallet(row).vault} /> },
    { id: "coin", header: "Market", width: "72px", cell: (row) => <span className="mono">{row.coin}</span> },
    { id: "side", header: "Side", width: "52px", cell: (row) => <span className={sideClass(row)}>{sideText(row)}</span> },
    { id: "value", header: "Value", width: "80px", numeric: true, cell: (row) => usdText(row.value) },
    { id: "leverage", header: "Leverage", width: "88px", numeric: true, cell: (row) => `${row.leverage}x ${row.margin}` },
    { id: "entry", header: "Entry", width: "84px", numeric: true, cell: (row) => (row.entryPx === null ? <NoData reason="Hyperliquid gives no entry price" /> : priceText(row.entryPx)) },
    { id: "pnl", header: "Unrealized", width: "88px", numeric: true, cell: (row) => (row.unrealizedPnl === null ? <NoData reason="Not given by Hyperliquid" /> : <span className={row.unrealizedPnl >= 0 ? "text-up" : "text-down"}>{signedUsdText(row.unrealizedPnl)}</span>) },
    { id: "dist", header: "Liq. dist., indicative", width: "132px", numeric: true, cell: (row) => <DistanceCell row={row} /> },
  ];

  const tip = (row: ExposurePositionRow) => (
    <>
      <TipTitle>{`${row.coin} ${sideText(row).toLowerCase()}, ${wallet(row).address}`}</TipTitle>
      <TipLine>
        <TipFigure label="Size" value={countText(Math.round(row.size))} />
        <TipFigure label="Mark" value={priceText(row.markPx)} />
        <TipFigure label="Liq. price" value={row.liquidationPx === null ? "none given" : priceText(row.liquidationPx)} />
        <TipFigure label="Margin used" value={usdText(row.marginUsed)} />
      </TipLine>
    </>
  );

  const control = (
    <div className="flex flex-wrap items-center gap-2">
      <PanelSearch value={search} onChange={(v) => change(() => setSearch(v))} placeholder="Search market" />
      <ChoiceSegment label="Side" options={(["all", "long", "short"] as const).map((value) => ({ value, label: value === "all" ? "All" : value === "long" ? "Long" : "Short" }))} value={side} onChange={(v) => change(() => setSide(v))} />
    </div>
  );

  return (
    <Panel
      id="traders-exposure-positions"
      title="Open positions"
      suffix="top traders, native"
      control={control}
      controlWraps
      capture={{ filename: "traders-exposure-positions" }}
      figures={
        <Figures>
          <Figure label="Positions" value={countText(data.rows.length)} sub={`${countText(data.wallets.length)} wallets`} />
        </Figures>
      }
      legend={
        <Legend
          items={[
            { label: "Long", tone: "up" },
            { label: "Short", tone: "down" },
            { label: "One row per address and market, largest value first" },
            { label: `–: ${WHY_NO_PRICE}` },
            { label: "Distance from the mark of the same read" }, { label: "Indicative above 100% and with cross margin" },
            ...(oldest !== null ? [{ label: `Wallets read from ${clockText(oldest)}` }] : []),
            ...(named ? [{ label: "Names: set by the holder, Hyperliquid ranking file" }] : []),
            ...(block && vaultsMissing(block.reasons) ? [{ label: "Vault marks not read" }] : []),
          ]}
        />
      }
      emptyLabel="No open position among the read wallets"
      skeletonSize={10}
      {...state}
    >
      {filtered.length === 0 ? (
        <p className="py-6 text-[12px] leading-4 text-text-secondary">No position matches this choice.</p>
      ) : phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => rowKey(row, data)}
          title="Open positions"
          description="Open positions of the read wallets, largest value first."
          card={(row) => (
            <PhoneCard
              head={
                <>
                  <span className="mono shrink-0">{row.coin}</span>
                  <span className={`shrink-0 ${sideClass(row)}`}>{sideText(row)}</span>
                  <AddressCell address={wallet(row).address} name={wallet(row).name} vault={wallet(row).vault} />
                </>
              }
              values={[
                <CardValue key="v" label="Value" value={usdText(row.value)} />,
                <CardValue key="l" label="Leverage" value={`${row.leverage}x ${row.margin}`} />,
                <CardValue key="d" label="Liq. dist." value={<DistanceCell row={row} />} />,
              ]}
            />
          )}
        />
      ) : (
        <DataTable caption="Open positions of the read wallets, largest value first" columns={columns} rows={rows} rowId={(row) => rowKey(row, data)} rowHeight={32} rowTip={tip} />
      )}
      {filtered.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-3 text-[12px] leading-4 text-text-secondary">
          <span aria-live="polite">{`Showing ${countText(rows.length)} of ${countText(filtered.length)} positions`}</span>
          {rows.length < filtered.length && (
            <button type="button" onClick={() => setShown((n) => n + POSITIONS_STEP)} className="focus-ring h-7 rounded-control border border-border-subtle bg-surface-2 px-2.5 text-text-primary hover:border-border-strong max-[760px]:h-11">
              {`Show ${Math.min(POSITIONS_STEP, filtered.length - rows.length)} more`}
            </button>
          )}
        </div>
      )}
    </Panel>
  );
}
