"use client";

import { PanelSelect } from "@/components/socle/PanelSelect";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { SPOT_SUPPLY_BASES, type SpotSupplyBasis, type SpotTokensRow } from "@/services/spot";
import { ListTools, Toggle } from "../../shared/ListTools";
import { BASIS_LABEL } from "../../shared/labels";
import { basesHeld, filterTokens, filtersSet, NO_TOKEN_FILTERS, TOKEN_SORTS } from "../model";
import type { TokenList } from "../useTokenList";

/** The controls of the list of all tokens: the search, the supply basis, the three switches and the order. */
export function TokenTools({ rows, list, phone }: { rows: readonly SpotTokensRow[]; list: TokenList; phone: boolean }) {
  const { filters, order, setFilters, setOrder } = list;
  // A count beside an option is what the other filters would list with it.
  const count = (patch: Partial<typeof filters>) => formatCount(filterTokens(rows, { ...filters, ...patch }).length);
  const held = basesHeld(rows);
  const bases = SPOT_SUPPLY_BASES.filter((basis) => held.includes(basis) || basis === filters.basis);
  const basisOptions = [{ value: "", label: `All supply bases · ${count({ basis: null })}` }, ...bases.map((basis) => ({ value: basis as string, label: `${BASIS_LABEL[basis]} · ${count({ basis })}` }))];

  return (
    <ListTools
      phone={phone}
      query={filters.q}
      onQuery={(q) => setFilters({ q })}
      searchLabel="Name, number or id"
      selects={<PanelSelect label="Supply basis" className={phone ? "w-full" : "w-[232px]"} options={basisOptions} value={filters.basis ?? ""} onChange={(value) => setFilters({ basis: value === "" ? null : (value as SpotSupplyBasis) })} />}
      toggles={
        <>
          <Toggle label="With a pair" on={filters.pair} onChange={(pair) => setFilters({ pair })} />
          <Toggle label="Traded in 24h" on={filters.traded} onChange={(traded) => setFilters({ traded })} />
          <Toggle label="Bridged only" on={filters.bridged} onChange={(bridged) => setFilters({ bridged })} />
        </>
      }
      sorts={TOKEN_SORTS}
      order={order}
      onOrder={setOrder}
      sortLabel="Sort the tokens by"
      chosen={filtersSet(filters)}
      onClear={(withQuery) => setFilters(withQuery ? NO_TOKEN_FILTERS : { ...NO_TOKEN_FILTERS, q: filters.q })}
      description="Filter and order the list of all tokens."
    />
  );
}
