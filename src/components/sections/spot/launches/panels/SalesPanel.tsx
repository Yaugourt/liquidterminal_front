"use client";

import { memo, useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotCurrency, SpotLaunches, SpotSale } from "@/services/spot";
import { spanText } from "../../../hip4/settled/labels";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { CardValue, PhoneCard } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dayText, hypeAmount } from "../../shared/labels";
import { ListFoot } from "../../shared/ListFoot";
import { ListInstead } from "../../shared/ListInstead";
import { blockNote } from "../../shared/reasons";
import { sortBy } from "../../shared/sort";
import { afterValue, deployerCell, OffRuleTag, offRuleText, PaidCell, SaleToken, saleName, startValue, volumeValue } from "../cells";
import { filterSales, minuteText, NO_SALE_FILTERS, offRuleSales, paidText, SALE_SORTS, slotsComputed } from "../model";
import type { SpotLaunchesRead } from "../read";
import type { SalesList } from "../useSalesList";
import { SalesTools } from "./SalesTools";

const pick = (answer: SpotLaunches) => answer.sales;
const EXPECTED = ["hyperliquid", "liquidterminal"] as const;
/** Rows added at a time: on a desktop, on a phone. */
const PAGE = 15;
const PHONE_PAGE = 10;
const ERAS: Array<{ value: SpotCurrency; label: string }> = [
  { value: "HYPE", label: "HYPE" },
  { value: "USDC", label: "USDC" },
];

/** The columns of the list; the widest give way first. A USDC sale has no slot. A Capture image is too narrow for the deployer and the volume. */
export function salesColumns(currency: SpotCurrency, computed: boolean): FitColumn<SpotSale>[] {
  const list: Array<FitColumn<SpotSale> | false> = [
    { id: "token", header: "Token", width: track(150, true), need: 150, fold: 0, cell: (row) => <SaleToken token={row.token} reason={row.tokenReason} number /> },
    { id: "paid", header: `Paid, ${currency}`, width: track(150), need: 150, fold: 0, numeric: true, cell: (row) => <PaidCell sale={row} /> },
    { id: "time", header: "Sold, UTC", width: track(144), need: 144, fold: 0, numeric: true, cell: (row) => minuteText(row.at) },
    currency === "HYPE" && computed && { id: "start", header: "Slot start, computed", width: track(124), need: 124, fold: 3, numeric: true, cell: startValue },
    currency === "HYPE" && computed && { id: "after", header: "Sold after, computed", width: track(124), need: 124, fold: 4, numeric: true, cell: afterValue },
    { id: "deployer", header: "Deployer", width: "minmax(216px,auto)", need: 216, fold: 2, captureHide: true, cell: deployerCell },
    { id: "volume", header: "Volume, 24h", width: track(100), need: 100, fold: 1, numeric: true, captureHide: true, cell: volumeValue },
  ];
  return list.filter((column): column is FitColumn<SpotSale> => column !== false);
}

const saleTip = (row: SpotSale) => (
  <>
    <TipTitle>{saleName(row.token, row.tokenReason)}</TipTitle>
    <TipLine>
      <TipFigure label="Paid" value={paidText(row.paid, row.currency)} />
      <TipFigure label="Sold" value={`${minuteText(row.at)} UTC`} />
    </TipLine>
    {row.slot && (
      <TipLine>
        {row.slot.startHype !== null && <TipFigure label="Slot start, computed" value={`${hypeAmount(row.slot.startHype)} HYPE`} />}
        <TipFigure label="Sold after, computed" value={spanText(row.slot.soldAfterMs)} />
      </TipLine>
    )}
    {row.slot?.offRule && <TipLine>{offRuleText(row)}</TipLine>}
    <TipLine>
      <span className="mono">{row.deployer}</span>
    </TipLine>
  </>
);

/**
 * Every past sale of the auction: searched, filtered, sorted and shown a few rows more at a time, all from the one
 * answer, so nothing here reads anything.
 */
export const SalesPanel = memo(function SalesPanel({ read, list }: { read: SpotLaunchesRead; list: SalesList }) {
  const phone = useIsPhone();
  const page = phone ? PHONE_PAGE : PAGE;
  const { currency, filters, order, pages } = list;

  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const block = read.data?.sales ?? null;
  const data = block?.data ?? null;
  const all = useMemo(() => data?.rows.filter((row) => row.currency === currency) ?? [], [data, currency]);
  const listed = useMemo(() => sortBy(filterSales(all, filters), SALE_SORTS[order.by].value, order.dir), [all, filters, order]);
  const shown = useMemo(() => listed.slice(0, pages * page), [listed, pages, page]);
  const deployers = useMemo(() => new Set(all.map((row) => row.deployer)).size, [all]);
  const computed = useMemo(() => slotsComputed(all), [all]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const table = useMemo(() => fitColumns(salesColumns(currency, computed), boxWidth), [currency, computed, boxWidth]);
  const note = block ? blockNote(block) : null;
  const splitAt = data?.splitAt ?? null;
  const latest = all[0];
  const claim = latest ? `${formatCount(all.length)} sales in ${currency} at the spot deploy auction; the latest paid ${paidText(latest.paid, latest.currency)} on ${dayText(latest.at)}.` : undefined;
  const drawn = (id: string) => (phone ? id === "volume" : table.some((column) => column.id === id));

  return (
    <Panel
      id="spot-launches-sales"
      title="Sales"
      suffix={splitAt === null ? currency : `${currency}, every sale ${currency === "HYPE" ? "since" : "until"} ${dayText(splitAt)}`}
      control={<PanelSegment<SpotCurrency> label="Unit paid" options={ERAS} value={currency} onChange={list.setCurrency} />}
      controlWraps
      capture={shown.length > 0 ? { filename: "spot-launch-sales", claim } : false}
      figures={
        data && (
          <Figures>
            <Figure label="Sales" value={formatCount(all.length)} sub={`paid in ${currency}`} />
            <Figure label="Deployers" size="sm" value={formatCount(deployers)} sub="distinct addresses" />
            {currency === "USDC" ? (
              <Figure label="Free" size="sm" value={formatCount(all.filter((row) => row.paid === 0).length)} sub="sales at 0" />
            ) : computed ? (
              <Figure label="Off the rule" size="sm" value={formatCount(offRuleSales(all).length)} sub={`of ${formatCount(all.length)} sales`} />
            ) : null}
          </Figures>
        )
      }
      legend={
        <Legend
          className="!whitespace-normal"
          items={[
            ...(drawn("start") || drawn("after")
              ? [{ label: `${drawn("after") ? (drawn("start") ? "Slot start and Sold after are" : "Sold after is") : "Slot start is"} computed by the rule of the slots, not read` }]
              : []),
            ...(drawn("volume") ? [{ label: "Volume: every pair of the token, in the 24 hours before the read", captureHide: true }] : []),
            ...(note ? [{ label: note }] : []),
          ]}
        />
      }
      skeletonSize={10}
      reserveHeight={620}
      emptyLabel="No sale listed"
      {...state}
    >
      {data && (
        <>
          {all.length > 0 && <SalesTools rows={all} list={list} phone={phone} />}
          {all.length === 0 ? (
            <p className="text-[13px] leading-5 text-text-secondary">{`No sale in ${currency}`}</p>
          ) : listed.length === 0 ? (
            <ListInstead text="No sale matches." action={{ label: "Clear the search and filters", onClick: () => list.setFilters(NO_SALE_FILTERS) }} />
          ) : phone ? (
            <ul data-sale-cards className="-mx-4">
              {shown.map((row) => (
                <PhoneCard
                  key={`${row.at}-${row.deployer}`}
                  head={
                    <span className="flex w-full min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                      <SaleToken token={row.token} reason={row.tokenReason} number />
                      {row.slot?.offRule && <OffRuleTag sale={row} />}
                      <span className="ml-auto text-[12px]">{deployerCell(row)}</span>
                    </span>
                  }
                  values={[
                    <CardValue key="p" label={`Paid, ${currency}`} value={hypeAmount(row.paid)} />,
                    <CardValue key="t" label="Sold, UTC" value={minuteText(row.at)} words />,
                    <CardValue key="v" label="Volume, 24h" value={volumeValue(row)} />,
                  ]}
                />
              ))}
            </ul>
          ) : (
            <div ref={boxRef} className="min-w-0">
              <DataTable caption={`The sales of the deploy auction in ${currency}`} columns={table} rows={shown} rowId={(row) => `${row.at}-${row.deployer}`} rowHeight={32} rowTip={saleTip} captureRows={10} emptyLabel="No sale matches" />
            </div>
          )}
          {all.length > 0 && (
            <ListFoot shown={shown.length} total={listed.length} noun={["sale", "sales"]} more={Math.min(page, listed.length - shown.length)} onMore={list.showMore} onAll={phone ? undefined : list.showAll} />
          )}
        </>
      )}
    </Panel>
  );
});
