"use client";

import { SortIcon } from "@/components/socle/panel-icons";
import { cn } from "@/lib/utils";
import type { TableSort, UserVaultRow, UserVaultsQuery } from "@/services/vaults";
import { Address, Return, Signed, Val, VaultName } from "../shared/bits";
import { FoldTable, type FoldColumn } from "../shared/FoldTable";
import { ageText, shareText, usdText } from "../shared/format";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { sortLabel } from "./labels";

interface SortColumn extends FoldColumn<UserVaultRow> {
  sort?: TableSort;
}

const NOT_READ = "This vault is not read one by one";
const CLOSED = "The list gives no gain for a closed vault";

/** `query.read` adds the three columns only the vaults read one by one have; the leader then moves under the name. */
export function vaultColumns({ window, read }: Pick<UserVaultsQuery, "window" | "read">, readAt: number): SortColumn[] {
  const column = (sort: TableSort, rest: Omit<SortColumn, "id" | "header" | "sort">): SortColumn => ({ id: sort, header: sortLabel(sort, window), sort, ...rest });
  const gainReason = (row: UserVaultRow) => (row.closed ? CLOSED : "The list gives no gain for this vault");
  const leader = (row: UserVaultRow) => <Address address={row.leader} />;
  return [
    column("name", {
      width: "minmax(200px,1fr)",
      cell: (row) => <VaultName address={row.address} name={row.name} tag={row.closed ? "closed" : row.reading?.depositsOpen === false ? "deposits off" : null} sub={read ? <span className="inline-flex items-center gap-1.5">Leader {leader(row)}</span> : undefined} />,
    }),
    column("value", { width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.valueUsd) }),
    column("gain", { width: "auto", numeric: true, phone: true, cell: (row) => <Signed value={row.gainUsd} reason={gainReason(row)} /> }),
    ...(read
      ? [
          column("return", { width: "auto", numeric: true, cell: (row) => <Return compact value={row.reading?.return ?? null} reason={row.reading?.returnReason ?? null} /> }),
          column("netFlow", { width: "auto", numeric: true, cell: (row) => <Signed value={row.reading?.netFlowUsd} reason={NOT_READ} /> }),
          column("leaderShare", { width: "auto", numeric: true, cell: (row) => <Val text={shareText(row.reading?.leaderShare)} reason={NOT_READ} /> }),
        ]
      : []),
    column("gainAll", { width: "auto", numeric: true, cell: (row) => <Signed value={row.gainSinceCreationUsd} reason={gainReason(row)} /> }),
    ...(read ? [] : [{ id: "leader", header: "Leader", width: "minmax(140px,auto)", cell: leader }]),
    column("age", { width: "auto", numeric: true, cell: (row) => ageText(row.createdAt, readAt) }),
  ];
}

interface VaultTableProps {
  rows: readonly UserVaultRow[];
  query: UserVaultsQuery;
  readAt: number;
  onSort: (sort: TableSort) => void;
}

/**
 * The table of all user vaults, sorted by the service: a heading asks for another order, it never sorts the rows on screen.
 * Local to the section: the kit's `DataTable` sorts what it is given.
 */
export function VaultTable({ rows, query, readAt, onSort }: VaultTableProps) {
  const phone = useIsPhone();
  const columns = vaultColumns(query, readAt);
  if (phone) return <FoldTable caption="All user vaults" columns={columns} rows={rows} rowId={(row) => row.address} />;
  const tracks = columns.map((column) => (column.numeric ? "minmax(max-content,0.3fr)" : column.width)).join(" ");
  const height = query.read ? "h-11" : "h-8";
  return (
    <div className="-mx-[var(--pin,0px)] min-w-0 overflow-x-auto px-[var(--pin,0px)] [scrollbar-width:thin]">
      <div role="table" aria-label="All user vaults" data-capture-rows={10} data-capture-keep={columns.map((_, index) => index).slice(0, 8).join(",")} data-capture-tracks={columns.map((column) => column.width).join("|")} style={{ gridTemplateColumns: tracks }} className="grid min-w-min items-center gap-x-3 text-sm leading-[18px]">
        <div role="row" className="contents">
          {columns.map(({ id, header, numeric, sort }) => {
            const direction = sort !== undefined && query.sort === sort ? (query.order === "asc" ? "ascending" : "descending") : "none";
            return (
              <div key={id} role="columnheader" aria-sort={sort ? direction : undefined} className={cn("flex h-7 min-w-0 items-start whitespace-nowrap text-[12px] leading-4 text-text-secondary", numeric && "min-w-max justify-end")}>
                {sort ? (
                  <button type="button" onClick={() => onSort(sort)} title={`Sort by ${header}`} className={cn("focus-ring inline-flex h-4 items-center gap-[5px] rounded-[2px] hover:text-text-primary", direction !== "none" && "text-text-primary")}>
                    {header}
                    <span data-capture-hide className="inline-flex">
                      <SortIcon direction={direction} />
                    </span>
                  </button>
                ) : (
                  header
                )}
              </div>
            );
          })}
        </div>
        {rows.map((row) => (
          <div key={row.address} role="row" className="contents group/row">
            {columns.map((column) => (
              <div key={column.id} role="cell" className={cn("flex min-w-0 items-center whitespace-nowrap border-t border-border-subtle group-hover/row:bg-surface-2", height, column.numeric && "mono min-w-max justify-end", row.closed && "text-text-secondary")}>
                {column.cell(row)}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
