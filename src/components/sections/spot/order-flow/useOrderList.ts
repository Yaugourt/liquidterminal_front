import { useCallback, useMemo, useState } from "react";
import type { ListOrder } from "../shared/ListTools";
import { ERRORED_SORTS, NO_ORDER_FILTERS, RUNNING_SORTS, type ErroredSort, type OrderFilters, type OrderView, type RunningSort } from "./model";

interface ListState {
  view: OrderView;
  filters: OrderFilters;
  running: ListOrder<RunningSort>;
  errored: ListOrder<ErroredSort>;
  /** How many pages of rows are shown, `Infinity` for all; another filter, order or list starts at the first one again. */
  pages: number;
}

const FIRST: ListState = { view: "running", filters: NO_ORDER_FILTERS, running: { by: "left", dir: RUNNING_SORTS.left.dir }, errored: { by: "started", dir: ERRORED_SORTS.started.dir }, pages: 1 };

export interface OrderList extends ListState {
  setView: (view: OrderView) => void;
  setFilters: (patch: Partial<OrderFilters>) => void;
  setRunning: (order: ListOrder<RunningSort>) => void;
  setErrored: (order: ListOrder<ErroredSort>) => void;
  showMore: () => void;
  showAll: () => void;
}

/** What the visitor chose for the list of orders. The page holds it, so folding the panel on a phone keeps it. */
export function useOrderList(): OrderList {
  const [state, setState] = useState<ListState>(FIRST);
  const setView = useCallback((view: OrderView) => setState((current) => (current.view === view ? current : { ...current, view, pages: 1 })), []);
  const setFilters = useCallback((patch: Partial<OrderFilters>) => setState((current) => ({ ...current, filters: { ...current.filters, ...patch }, pages: 1 })), []);
  const setRunning = useCallback((running: ListOrder<RunningSort>) => setState((current) => ({ ...current, running, pages: 1 })), []);
  const setErrored = useCallback((errored: ListOrder<ErroredSort>) => setState((current) => ({ ...current, errored, pages: 1 })), []);
  const showMore = useCallback(() => setState((current) => ({ ...current, pages: current.pages + 1 })), []);
  const showAll = useCallback(() => setState((current) => ({ ...current, pages: Infinity })), []);
  return useMemo(() => ({ ...state, setView, setFilters, setRunning, setErrored, showMore, showAll }), [state, setView, setFilters, setRunning, setErrored, showMore, showAll]);
}
