import { useCallback, useMemo, useState } from "react";
import type { SpotSupplyBasis } from "@/services/spot";
import type { ListOrder } from "../shared/ListTools";
import { NO_TOKEN_FILTERS, TOKEN_SORTS, type TokenFilters, type TokenSort } from "./model";

interface ListState {
  filters: TokenFilters;
  order: ListOrder<TokenSort>;
  /** How many pages of rows are shown; another filter or order starts at the first one again. */
  pages: number;
}

const FIRST: ListState = { filters: NO_TOKEN_FILTERS, order: { by: "volume", dir: TOKEN_SORTS.volume.dir }, pages: 1 };

export interface TokenList extends ListState {
  setFilters: (patch: Partial<TokenFilters>) => void;
  setOrder: (order: ListOrder<TokenSort>) => void;
  showMore: () => void;
  /** Lists exactly the tokens of one supply basis: the other filters and the search are put back. */
  showBasis: (basis: SpotSupplyBasis) => void;
}

/** What the visitor chose for the list of all tokens. The page holds it: the supply basis panel filters the same list. */
export function useTokenList(): TokenList {
  const [state, setState] = useState<ListState>(FIRST);
  const setFilters = useCallback((patch: Partial<TokenFilters>) => setState((current) => ({ ...current, filters: { ...current.filters, ...patch }, pages: 1 })), []);
  const setOrder = useCallback((order: ListOrder<TokenSort>) => setState((current) => ({ ...current, order, pages: 1 })), []);
  const showMore = useCallback(() => setState((current) => ({ ...current, pages: current.pages + 1 })), []);
  const showBasis = useCallback((basis: SpotSupplyBasis) => setState((current) => ({ ...current, filters: { ...NO_TOKEN_FILTERS, basis }, pages: 1 })), []);
  return useMemo(() => ({ ...state, setFilters, setOrder, showMore, showBasis }), [state, setFilters, setOrder, showMore, showBasis]);
}
