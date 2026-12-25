"use client";

import { useMemo, useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { PanelSelect } from "@/components/socle/PanelSelect";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { BAR_TONE_CLASS } from "@/components/socle/tones";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount, formatFundingYearPercent, formatMarketPrice, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Hip3DexMarketRow, Hip3DexMarkets, Hip3DexPage } from "@/services/hip3";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { categoryLabel } from "../../../perpetuals/shared/labels";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { feeScaleText, monthYear } from "../../dexs/labels";
import { perpetualsDoor } from "../../shared/doors";
import { fitColumns, track, type FitColumn } from "../../shared/fitColumns";
import { pctText, signedBpText } from "../../shared/labels";
import { MarketLink } from "../MarketLink";
import { categoryOptions, columnEmpty, filterMarkets, noneLive } from "../model";
import type { Hip3DexPageRead } from "../read";

const pick = (answer: Hip3DexPage) => answer.markets;
const EXPECTED = ["hyperliquid", "hypedexer"] as const;
const isEmpty = (data: Hip3DexMarkets) => data.rows.length === 0;
/** Rows shown before "Show all": the table of a 150 market DEX never prints every row at once. */
const PAGE_SIZE = 25;

type Shown = "live" | "all";

const usdCell = (value: number | null) => (value === null ? <NoData reason="This figure is not read" /> : formatUsdFigure(value));
const HaltedTag = () => <em className="rounded-[3px] border border-border-subtle px-1 font-sans text-[12px] font-normal not-italic leading-4 text-text-secondary">Halted</em>;
const scaleText = (value: number | null) => feeScaleText(value === null ? null : { min: value, max: value, atOne: 0 });

/** How much of its own cap a market has used: a short gauge and the share. A market with no cap of its own has a dash and no bar. */
function CapCell({ row }: { row: Hip3DexMarketRow }) {
  const used = row.capUsedPct;
  if (used == null) return <NoData reason={row.status !== "live" ? "A halted market has no open interest to compare with a cap" : "This market has no cap of its own"} />;
  return (
    <span className="inline-flex items-center gap-2" title={`Own cap: ${formatUsdFigure(row.capUsd)}`}>
      <span aria-hidden className="relative h-1.5 w-14 shrink-0 overflow-hidden rounded-[1px] bg-surface-3">
        <i data-bar data-value={used} className={`absolute inset-y-0 left-0 block rounded-[1px] ${BAR_TONE_CLASS.hip3}`} style={{ width: `${used > 0 ? Math.max(2, Math.min(100, used)) : 0}%` }} />
      </span>
      {pctText(used / 100)}
    </span>
  );
}

function tipOf(row: Hip3DexMarketRow) {
  return (
    <>
      <TipTitle>{`${row.name}${row.category ? `, ${categoryLabel(row.category)}` : ""}${row.status === "halted" ? ", halted" : row.status === "not_read" ? ", not read yet" : ""}`}</TipTitle>
      {(row.markPx !== null || row.oraclePx !== null) && (
        <TipLine>
          {row.markPx !== null && <TipFigure label="Mark" value={formatMarketPrice(row.markPx)} />}
          {row.oraclePx !== null && <TipFigure label="Oracle" value={formatMarketPrice(row.oraclePx)} />}
          {row.gapBp !== null && <TipFigure label="Gap" value={`${signedBpText(row.gapBp)} bp`} />}
        </TipLine>
      )}
      <TipLine>
        {row.maxLeverage !== null && <TipFigure label="Max leverage" value={`${row.maxLeverage}x`} />}
        {row.marginMode !== null && <TipFigure label="Margin" value={row.marginMode} />}
        {row.capUsd !== null && <TipFigure label="Own cap" value={formatUsdFigure(row.capUsd)} />}
      </TipLine>
      <TipLine>
        {row.feeScale !== null && <TipFigure label="Fee scale" value={`${scaleText(row.feeScale)}${row.feeScaleChangedAt !== null ? ` since ${monthYear(row.feeScaleChangedAt)}` : ""}`} />}
        {row.growth !== null && <TipFigure label="Growth mode" value={row.growth ? "Yes" : "No"} />}
        {row.fundingMultiplier !== null && <TipFigure label="Funding multiplier" value={String(row.fundingMultiplier)} />}
      </TipLine>
      {row.status === "live" && (
        <TipLine>
          {row.fundingYr !== null && <TipFigure label="Funding" value={`${formatFundingYearPercent(row.fundingYr)} a year`} />}
          {row.feesUsd !== null && <TipFigure label="Fees 24h" value={formatUsdFigure(row.feesUsd)} />}
          {row.trades !== null && <TipFigure label="Trades 24h" value={formatCount(row.trades)} />}
        </TipLine>
      )}
    </>
  );
}

/**
 * Every market of the DEX in one table, the heart of the page: 24 hour volume, open interest, how much of its own cap
 * each has used, funding, the gap to its oracle, fees and trades. It opens on the live markets (a DEX with nothing live
 * opens on the halted ones), 25 rows at a time. The table never scrolls sideways on a desktop width: where the box is
 * too narrow the least important column is folded (trades, then the leverage, the category, the gap, the fees, the
 * funding, the cap), and what it said stays in the row's tip. A column that is unknown on every row shown is folded
 * too, and a DEX with every market halted has no volume, open interest, fees or trades columns (the ribbon says
 * they are zero). A phone shows ten cards of three values.
 */
export function MarketsPanel({ read, dex }: { read: Hip3DexPageRead; dex: string }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const all = useMemo(() => read.data?.markets.data?.rows ?? [], [read.data]);
  const live = useMemo(() => all.filter((row) => row.status === "live"), [all]);
  const halted = all.length - live.length;
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [choice, setChoice] = useState<Shown>("live");
  const shown: Shown = choice === "all" || live.length === 0 ? "all" : "live";
  const base = shown === "all" ? all : live;
  const rows = useMemo(() => filterMarkets(base, query, category), [base, query, category]);
  const categories = useMemo(() => categoryOptions(all), [all]);
  // The DEX as a whole is stopped (no live market): the columns of a trading market have nothing to say.
  const stopped = noneLive(all);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();

  const columns = useMemo(() => {
    const some = (value: (row: Hip3DexMarketRow) => unknown) => !columnEmpty(rows, value);
    const list: Array<FitColumn<Hip3DexMarketRow> | false> = [
      { id: "market", header: "Market", width: track(120, true), need: 120, fold: 0, sortValue: (row) => row.name, firstDirection: "asc", cell: (row) => <span className="inline-flex min-w-0 items-center gap-2"><MarketLink id={row.id} name={row.name} />{row.status === "halted" && <HaltedTag />}</span> },
      some((row) => row.category) && { id: "category", header: "Category", width: track(92), need: 92, fold: 6, sortValue: (row) => row.category, firstDirection: "asc", cell: (row) => (row.category === null ? <NoData reason="A halted market has no category" /> : categoryLabel(row.category)) },
      !stopped && { id: "volume", header: "24h volume", width: track(92), need: 92, fold: 0, numeric: true, sortValue: (row) => row.volumeUsd, cell: (row) => usdCell(row.volumeUsd) },
      !stopped && { id: "oi", header: "Open interest", width: track(100), need: 100, fold: 0, numeric: true, sortValue: (row) => row.oiUsd, cell: (row) => usdCell(row.oiUsd) },
      some((row) => row.capUsedPct) && { id: "cap", header: "Cap used", width: track(116), need: 116, fold: 2, numeric: true, sortValue: (row) => row.capUsedPct, cell: (row) => <CapCell row={row} /> },
      some((row) => row.fundingYr) && { id: "funding", header: "Funding yr", width: track(84), need: 84, fold: 3, numeric: true, sortValue: (row) => row.fundingYr, cell: (row) => (row.fundingYr === null ? <NoData reason="A halted market has no funding" /> : formatFundingYearPercent(row.fundingYr)) },
      some((row) => row.gapBp) && { id: "gap", header: "Gap bp", width: track(70), need: 70, fold: 5, numeric: true, sortValue: (row) => (row.gapBp === null ? null : Math.abs(row.gapBp)), cell: (row) => (row.gapBp === null ? <NoData reason="A halted market has no mark to compare with its oracle" /> : signedBpText(row.gapBp)) },
      !stopped && { id: "fees", header: "Fees 24h", width: track(84), need: 84, fold: 4, numeric: true, sortValue: (row) => row.feesUsd, cell: (row) => usdCell(row.feesUsd) },
      !stopped && { id: "trades", header: "Trades 24h", width: track(88), need: 88, fold: 7, numeric: true, sortValue: (row) => row.trades, cell: (row) => (row.trades === null ? <NoData reason="This figure is not read" /> : formatCount(row.trades)) },
      some((row) => row.maxLeverage) && { id: "leverage", header: "Max lev.", width: track(76), need: 76, fold: 8, numeric: true, sortValue: (row) => row.maxLeverage, cell: (row) => (row.maxLeverage === null ? <NoData reason="The maximum leverage is not read" /> : `${row.maxLeverage}x`) },
      stopped && some((row) => row.feeScale) && { id: "fee", header: "Fee scale", width: track(88), need: 88, fold: 9, numeric: true, sortValue: (row) => row.feeScale, cell: (row) => scaleText(row.feeScale) ?? <NoData reason="The fee scale is not read" /> },
      stopped && some((row) => row.marginMode) && { id: "margin", header: "Margin", width: track(110), need: 110, fold: 10, sortValue: (row) => row.marginMode, firstDirection: "asc", cell: (row) => row.marginMode ?? <NoData reason="The margin mode is not read" /> },
    ];
    return fitColumns(list.filter((column): column is FitColumn<Hip3DexMarketRow> => column !== false), phone ? 0 : boxWidth);
  }, [rows, stopped, phone, boxWidth]);

  const hasVolume = columns.some((column) => column.id === "volume");
  const control = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <PanelSearch value={query} onChange={setQuery} placeholder="Search market" />
      {categories.length > 1 && <PanelSelect label="Category" value={category} onChange={setCategory} options={[{ value: "all", label: "All categories" }, ...categories.map((option) => ({ value: option.value, label: `${categoryLabel(option.value)} ${option.count}` }))]} />}
      {halted > 0 && live.length > 0 && <PanelSegment label="Markets shown" value={shown} onChange={setChoice} options={[{ value: "live", label: `Live ${live.length}` }, { value: "all", label: `All ${all.length}` }]} />}
    </div>
  );
  const top = live[0] ? [...live].sort((a, b) => (b.oiUsd ?? -1) - (a.oiUsd ?? -1))[0] : null;
  const notes = [
    shown === "all" ? `${formatCount(all.length)} markets: ${formatCount(live.length)} live, ${formatCount(halted)} halted` : `${formatCount(live.length)} live markets shown, ${formatCount(halted)} halted hidden`,
    ...(rows.length !== base.length ? [`${formatCount(rows.length)} match the search`] : []),
    ...(columns.some((column) => column.id === "cap") ? ["Cap used: open interest over the market's own cap"] : []),
  ];

  return (
    <Panel
      id="hip3-dex-markets"
      title="Markets"
      suffix={all.length > 0 ? `${formatCount(live.length)} of ${formatCount(all.length)} live` : undefined}
      control={control}
      controlWraps
      legend={<Legend items={notes.map((label) => ({ label }))} />}
      door={perpetualsDoor("Markets")}
      capture={{ filename: `hip3-dex-${dex}-markets`, claim: top ? `${dex} has ${formatCount(live.length)} live markets of ${formatCount(all.length)} listed; the largest by open interest is ${top.name} with ${formatUsdFigure(top.oiUsd)}.` : undefined }}
      emptyLabel="No market on this DEX"
      skeletonSize={8}
      reserveHeight={320}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => row.id}
          title={`Markets of ${dex}`}
          description="The markets of this DEX with their 24 hour volume, open interest and cap used."
          card={(row) => (
            <PhoneCard
              head={<span className="inline-flex min-w-0 items-center gap-2"><MarketLink id={row.id} name={row.name} />{row.status === "halted" && <HaltedTag />}</span>}
              values={
                hasVolume
                  ? [<CardValue key="v" label="24h volume" value={usdCell(row.volumeUsd)} />, <CardValue key="o" label="Open interest" value={usdCell(row.oiUsd)} />, <CardValue key="c" label="Cap used" value={row.capUsedPct == null ? <NoData reason="This market has no cap of its own" /> : pctText(row.capUsedPct / 100)} />]
                  : [<CardValue key="l" label="Max leverage" value={row.maxLeverage === null ? <NoData reason="The maximum leverage is not read" /> : `${row.maxLeverage}x`} />, <CardValue key="f" label="Fee scale" value={scaleText(row.feeScale) ?? <NoData reason="The fee scale is not read" />} />, <CardValue key="m" label="Margin" words value={row.marginMode ?? <NoData reason="The margin mode is not read" />} />]
              }
            />
          )}
        />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable
            caption={`Markets of ${dex}`}
            columns={columns}
            rows={rows}
            rowId={(row) => row.id}
            rowHeight={32}
            rowTip={tipOf}
            isDimmed={(row) => row.status !== "live"}
            defaultSort={columns.some((column) => column.id === "volume") ? { column: "volume", direction: "desc" } : { column: "market", direction: "asc" }}
            pageSize={PAGE_SIZE}
            captureRows={10}
            emptyLabel="No market matches"
          />
        </div>
      )}
    </Panel>
  );
}
