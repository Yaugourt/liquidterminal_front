import { useCallback, useMemo, useState } from "react";
import type { SpotCurrency } from "@/services/spot";
import type { ListOrder } from "../shared/ListTools";
import { NO_SALE_FILTERS, SALE_SORTS, type SaleFilters, type SaleSort } from "./model";

interface ListState {
  currency: SpotCurrency;
  filters: SaleFilters;
  order: ListOrder<SaleSort>;
  /** How many pages of rows are shown, `Infinity` for all; another filter or order starts at the first one again. */
  pages: number;
}

const BY_TIME: ListOrder<SaleSort> = { by: "time", dir: SALE_SORTS.time.dir };
const FIRST: ListState = { currency: "HYPE", filters: NO_SALE_FILTERS, order: BY_TIME, pages: 1 };

export interface SalesList extends ListState {
  /** The other era: its own sorts and filters, the search kept. */
  setCurrency: (currency: SpotCurrency) => void;
  setFilters: (patch: Partial<SaleFilters>) => void;
  setOrder: (order: ListOrder<SaleSort>) => void;
  showMore: () => void;
  showAll: () => void;
}

/** What the visitor chose for the list of every sale. */
export function useSalesList(): SalesList {
  const [state, setState] = useState<ListState>(FIRST);
  const setCurrency = useCallback((currency: SpotCurrency) => setState((current) => (current.currency === currency ? current : { ...FIRST, currency, filters: { ...NO_SALE_FILTERS, q: current.filters.q } })), []);
  const setFilters = useCallback((patch: Partial<SaleFilters>) => setState((current) => ({ ...current, filters: { ...current.filters, ...patch }, pages: 1 })), []);
  const setOrder = useCallback((order: ListOrder<SaleSort>) => setState((current) => ({ ...current, order, pages: 1 })), []);
  const showMore = useCallback(() => setState((current) => ({ ...current, pages: current.pages + 1 })), []);
  const showAll = useCallback(() => setState((current) => ({ ...current, pages: Infinity })), []);
  return useMemo(() => ({ ...state, setCurrency, setFilters, setOrder, showMore, showAll }), [state, setCurrency, setFilters, setOrder, showMore, showAll]);
}
