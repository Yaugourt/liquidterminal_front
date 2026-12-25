"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { PanelSelect } from "@/components/socle/PanelSelect";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import type { AgeKey, SizeKey, TableSort, UserVaultTable } from "@/services/vaults";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { QuietButton, ReadNotes } from "../shared/bits";
import { countText, plural, WINDOW_OPTIONS } from "../shared/format";
import { Key } from "../shared/ink";
import type { PanelOf } from "../shared/panel";
import { AGE_OPTIONS, DEPOSIT_OPTIONS, looksLikeAddress, READ_ONLY_SORTS, SIZE_OPTIONS, sortLabel } from "./labels";
import { FIRST_ROWS, MORE_ROWS, type TableQuery } from "./useTableQuery";
import { VaultTable } from "./VaultTable";

export const TABLE_ID = "user-vaults-table";

interface TablePanelProps extends PanelOf<UserVaultTable> {
  table: TableQuery;
  /** The rows on screen answer the filters on screen. */
  isCurrent: boolean;
  hasFailed: boolean;
}

const SORTS: readonly TableSort[] = ["value", "gain", "gainAll", "age", "name"];
const READ_SORTS: readonly TableSort[] = ["value", "gain", "return", "netFlow", "leaderShare", "gainAll", "age", "name"];

/** Every open vault led by a user, twenty at a time. The search, the filters, the sort and the pages are the service's. */
export function TablePanel({ block, state, table, isCurrent, hasFailed }: TablePanelProps) {
  const phone = useIsPhone();
  const [open, setOpen] = useState(false);
  const { query, text, set } = table;
  const d = block?.data ?? null;
  const waiting = d !== null && !isCurrent;
  const failed = waiting && hasFailed;
  const typing = text.trim() !== query.q;
  const byAddress = looksLikeAddress(query.q);
  const from = d ? (d.page - 1) * d.limit + 1 : 0;
  const closedRows = d ? d.rows.filter((row) => row.closed).length : 0;
  const pages = d && (d.page > 1 || d.hasMore);

  const filters = (
    <>
      <PanelSelect label="Value of a vault" options={SIZE_OPTIONS} value={query.size ?? ""} onChange={(value) => set({ size: (value || null) as SizeKey | null })} />
      <PanelSelect label="Age of a vault" options={AGE_OPTIONS} value={query.age ?? ""} onChange={(value) => set({ age: (value || null) as AgeKey | null })} />
      <PanelSelect label="Deposits" options={DEPOSIT_OPTIONS} value={query.deposits ?? ""} onChange={(value) => set({ deposits: (value || null) as "on" | "off" | null })} />
      <QuietButton pressed={query.read} onClick={() => set({ read: !query.read })}>
        $100K or more, all columns
      </QuietButton>
      <QuietButton pressed={query.closed} disabled={byAddress} onClick={() => set({ closed: !query.closed })}>
        Show closed
      </QuietButton>
    </>
  );
  return (
    <Panel
      id={TABLE_ID}
      title="All user vaults"
      suffix={d && !waiting ? `${countText(d.openMatches)} open${table.isFiltered ? " match" : ""}` : undefined}
      {...state}
      skeletonSize={20}
      legend={
        d && (
          <>
            <Key>Names are written by the leaders, not a recommendation</Key>
            <Key>Closed vaults are not counted</Key>
            {byAddress && <Key>A search by address also looks at the closed vaults</Key>}
            {(query.deposits !== null || READ_ONLY_SORTS.has(query.sort)) && !query.read && <Key>Only the vaults read one by one have this figure</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
    >
      <div data-capture-hide className="mb-3 flex flex-wrap items-center gap-2">
        <PanelSearch value={text} onChange={table.setText} placeholder="Name or address" className="max-[760px]:w-full" />
        <PanelSegment label="Window" options={WINDOW_OPTIONS} value={query.window} onChange={(window) => set({ window })} />
        {phone ? (
          <>
            <PanelSelect label="Sort by" options={(query.read ? READ_SORTS : SORTS).map((sort) => ({ value: sort, label: `By ${sortLabel(sort, query.window).toLowerCase()}` }))} value={query.sort} onChange={(sort) => table.sortBy(sort as TableSort)} />
            <QuietButton pressed={open} onClick={() => setOpen((value) => !value)}>
              Filters
            </QuietButton>
            {open && <div className="flex w-full flex-wrap gap-2">{filters}</div>}
          </>
        ) : (
          filters
        )}
        {query.leader && <QuietButton onClick={() => set({ leader: null })}>{`Leader ${truncateAddress(query.leader)} ×`}</QuietButton>}
        {table.isFiltered && !query.leader && <QuietButton onClick={table.reset}>Clear</QuietButton>}
      </div>
      {failed ? (
        <p className="flex flex-wrap items-center gap-3 py-6 text-[13px] leading-5 text-text-secondary">
          The vaults for these filters could not be read.
          <QuietButton onClick={state.onRetry}>Retry</QuietButton>
        </p>
      ) : (
        d && (
          <div aria-busy={waiting || typing} className={cn("transition-opacity", (waiting || typing) && "opacity-45")}>
            {d.rows.length > 0 ? (
              <VaultTable rows={d.rows} query={query} readAt={block?.readAt ?? 0} onSort={table.sortBy} />
            ) : (
              <p className="py-6 text-[13px] leading-5 text-text-secondary">{`No ${query.closed ? "vault" : "open vault"} matches.${query.closed ? "" : " A closed vault is found by its address or with Show closed."}`}</p>
            )}
          </div>
        )
      )}
      {d && !failed && d.rows.length > 0 && (
        <p data-capture-hide className="mt-3 flex flex-wrap items-center gap-2 text-[12px] leading-4 text-text-secondary">
          <span aria-live="polite" className="mr-1">
            {waiting ? "Loading" : `${countText(from)} to ${countText(from + d.rows.length - 1)}${d.openMatches > 0 ? ` of ${countText(d.openMatches)} open` : ""}${closedRows > 0 ? `, ${plural(closedRows, "closed vault")} shown` : ""}`}
          </span>
          {pages && (
            <>
              <QuietButton disabled={waiting || d.page <= 1} onClick={() => table.setPage(d.page - 1)}>
                Previous
              </QuietButton>
              <QuietButton disabled={waiting || !d.hasMore} onClick={() => table.setPage(d.page + 1)}>
                Next
              </QuietButton>
            </>
          )}
          {(pages || query.limit === MORE_ROWS) && (
            <QuietButton disabled={waiting} onClick={() => set({ limit: query.limit === MORE_ROWS ? FIRST_ROWS : MORE_ROWS })}>
              {`Show ${query.limit === MORE_ROWS ? FIRST_ROWS : MORE_ROWS} a page`}
            </QuietButton>
          )}
        </p>
      )}
    </Panel>
  );
}
