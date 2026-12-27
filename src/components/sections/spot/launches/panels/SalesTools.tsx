"use client";

import { PanelSelect } from "@/components/socle/PanelSelect";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotOutcome, SpotSale } from "@/services/spot";
import { ListTools, Toggle } from "../../shared/ListTools";
import { filterSales, NO_SALE_FILTERS, OUTCOMES, saleFiltersSet, saleSorts, slotsComputed } from "../model";
import type { SalesList } from "../useSalesList";

/** The controls of the list of every sale: the search, what became of the token, the rule and the order. */
export function SalesTools({ rows, list, phone }: { rows: readonly SpotSale[]; list: SalesList; phone: boolean }) {
  const { currency, filters, order, setFilters, setOrder } = list;
  // A count beside an option is what the other filters would list with it.
  const count = (patch: Partial<typeof filters>) => formatCount(filterSales(rows, { ...filters, ...patch }).length);
  const options = [{ value: "", label: `All outcomes · ${count({ outcome: null })}` }, ...OUTCOMES.map((outcome) => ({ value: outcome.id as string, label: `${outcome.label} · ${count({ outcome: outcome.id })}` }))];

  return (
    <ListTools
      phone={phone}
      query={filters.q}
      onQuery={(q) => setFilters({ q })}
      searchLabel="Name, # or address"
      selects={<PanelSelect label="What became of the token" className={phone ? "w-full" : "w-[220px]"} options={options} value={filters.outcome ?? ""} onChange={(value) => setFilters({ outcome: value === "" ? null : (value as SpotOutcome) })} />}
      toggles={slotsComputed(rows) && <Toggle label="Off the rule" on={filters.offRule} onChange={(offRule) => setFilters({ offRule })} />}
      sorts={saleSorts(currency, slotsComputed(rows))}
      order={order}
      onOrder={setOrder}
      sortLabel="Sort the sales by"
      chosen={saleFiltersSet(filters)}
      onClear={(withQuery) => setFilters(withQuery ? NO_SALE_FILTERS : { ...NO_SALE_FILTERS, q: filters.q })}
      description="Filter and order the list of every sale."
    />
  );
}
