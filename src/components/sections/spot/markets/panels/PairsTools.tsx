"use client";

import { PanelSelect } from "@/components/socle/PanelSelect";
import { formatCount, formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { SpotPairRow } from "@/services/spot";
import { ListTools, Toggle, type ListOrder } from "../../shared/ListTools";
import { filterPairs, filtersSet, NO_PAIR_FILTERS, PAIR_SORTS, quoteTotals, VOLUME_FLOORS, type PairFilters, type PairSort } from "../model";

export type PairOrder = ListOrder<PairSort>;

export interface PairsToolsProps {
  rows: readonly SpotPairRow[];
  filters: PairFilters;
  onFilters: (patch: Partial<PairFilters>) => void;
  order: PairOrder;
  onOrder: (order: PairOrder) => void;
  phone: boolean;
}

/** The controls of the list of pairs: the search, the quote token, the least volume, the idle and bridged switches and the order. */
export function PairsTools({ rows, filters, onFilters, order, onOrder, phone }: PairsToolsProps) {
  // A count beside an option is what the other filters would list with it.
  const count = (patch: Partial<PairFilters>) => formatCount(filterPairs(rows, { ...filters, ...patch }).length);
  const quoteOptions = [{ value: "", label: `All quotes · ${count({ quote: null })}` }, ...quoteTotals(rows).map(({ token }) => ({ value: String(token.index), label: `${token.name} · ${count({ quote: token.index })}` }))];
  const floorOptions = [{ value: "0", label: "Any volume" }, ...VOLUME_FLOORS.map((floor) => ({ value: String(floor), label: `${formatUsdAxis(floor)} or more` }))];
  const cleared: Partial<PairFilters> = { quote: NO_PAIR_FILTERS.quote, min: NO_PAIR_FILTERS.min, idle: NO_PAIR_FILTERS.idle, bridged: NO_PAIR_FILTERS.bridged };

  return (
    <ListTools
      phone={phone}
      query={filters.q}
      onQuery={(q) => onFilters({ q })}
      searchLabel="Search pairs"
      selects={
        <>
          <PanelSelect label="Quote token" className={phone ? "w-full" : "w-[148px]"} options={quoteOptions} value={filters.quote === null ? "" : String(filters.quote)} onChange={(value) => onFilters({ quote: value === "" ? null : Number(value) })} />
          <PanelSelect label="Least volume, 24h" className={phone ? "w-full" : "w-[132px]"} options={floorOptions} value={String(filters.min)} onChange={(value) => onFilters({ min: Number(value) })} />
        </>
      }
      toggles={
        <>
          <Toggle label="Show idle pairs" on={filters.idle} onChange={(idle) => onFilters({ idle })} />
          <Toggle label="Bridged only" on={filters.bridged} onChange={(bridged) => onFilters({ bridged })} />
        </>
      }
      sorts={PAIR_SORTS}
      order={order}
      onOrder={onOrder}
      sortLabel="Sort the pairs by"
      chosen={filtersSet(filters)}
      onClear={(withQuery) => onFilters(withQuery ? NO_PAIR_FILTERS : cleared)}
      description="Filter and order the list of pairs."
    />
  );
}
