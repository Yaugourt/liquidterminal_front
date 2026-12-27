"use client";

import { PanelSegment } from "@/components/socle/PanelSegment";
import { PanelSelect } from "@/components/socle/PanelSelect";
import type { SpotFlowErroredOrder } from "@/services/spot";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { ListTools } from "../../shared/ListTools";
import { ERRORED_SORTS, NO_ORDER_FILTERS, pairChoices, RUNNING_SORTS, type ErroredSort, type LiveOrder, type RunningSort, type SideFilter } from "../model";
import type { OrderList } from "../useOrderList";

const SIDES: Array<{ value: SideFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "B", label: "Buys" },
  { value: "A", label: "Sells" },
];

/** The controls of the list of orders: the search (a pair or a wallet), the pair, the side and the order. */
export function OrderTools({ rows, list, phone }: { rows: ReadonlyArray<LiveOrder | SpotFlowErroredOrder>; list: OrderList; phone: boolean }) {
  const { filters, view } = list;
  const choices = pairChoices(rows);
  // A pair chosen in one list may have no order in the other: it stays in the drop-down, so it can be put back.
  const missing = filters.pair !== "" && !choices.some((choice) => choice.coin === filters.pair);
  const options = [{ value: "", label: "All pairs" }, ...choices.map((choice) => ({ value: choice.coin, label: `${choice.name} (${formatCount(choice.orders)})` })), ...(missing ? [{ value: filters.pair, label: "Chosen pair (0)" }] : [])];
  const shared = {
    phone,
    query: filters.q,
    onQuery: (q: string) => list.setFilters({ q }),
    searchLabel: "Search pair or wallet",
    selects: (
      <>
        <PanelSelect label="Pair" options={options} value={filters.pair} onChange={(pair) => list.setFilters({ pair })} className={phone ? "w-full" : undefined} />
        <PanelSegment<SideFilter> label="Side" options={SIDES} value={filters.side} onChange={(side) => list.setFilters({ side })} />
      </>
    ),
    toggles: null,
    sortLabel: "Sort the orders by",
    chosen: (filters.pair !== "" ? 1 : 0) + (filters.side !== "all" ? 1 : 0),
    onClear: (withQuery: boolean) => list.setFilters(withQuery ? NO_ORDER_FILTERS : { pair: "", side: "all" }),
    description: "Choose the pair, the side and the order of the list.",
  };
  return view === "running" ? (
    <ListTools<RunningSort, LiveOrder> {...shared} sorts={RUNNING_SORTS} order={list.running} onOrder={list.setRunning} />
  ) : (
    <ListTools<ErroredSort, SpotFlowErroredOrder> {...shared} sorts={ERRORED_SORTS} order={list.errored} onOrder={list.setErrored} />
  );
}
