"use client";

import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { SortIcon } from "@/components/socle/panel-icons";
import { cn } from "@/lib/utils";
import type { SetRow, WindowId } from "@/services/validators";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { FoldTable } from "../shared/FoldTable";
import { setColumns, type Sort, type SortKey } from "./columns";

const NARROW_PX = 1080;
export const PHONE_ROWS = 10;

/** The register. Local to the section: a heading sorts the filtered rows, and the same sort is a list on a phone, where the kit's `DataTable` keeps its own. */
export function SetTable({ rows, window, sort, onSort }: { rows: readonly SetRow[]; window: WindowId; sort: Sort; onSort: (key: SortKey) => void }) {
  const phone = useIsPhone();
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  if (phone) return <FoldTable caption="All validators" columns={setColumns(window, false)} rows={rows} rowId={(row) => row.validator.address} pageSize={PHONE_ROWS} />;
  const columns = setColumns(window, width > 0 && width < NARROW_PX);
  const tracks = columns.map((column) => (column.id === "name" ? "minmax(180px,1.6fr)" : "minmax(max-content,0.5fr)")).join(" ");
  return (
    <div ref={ref} className="min-w-0">
      <div role="table" aria-label="All validators" data-capture-rows={rows.length} style={{ gridTemplateColumns: tracks }} className="grid gap-x-3 text-sm leading-[18px]">
        <div role="row" className="contents">
          {columns.map(({ id, header, numeric, sort: key }) => {
            const direction = sort.key === key ? (sort.down ? "descending" : "ascending") : "none";
            return (
              <div key={id} role="columnheader" aria-sort={direction} className={cn("flex h-7 items-start whitespace-nowrap text-[12px] leading-4 text-text-secondary", numeric && "justify-end")}>
                <button type="button" onClick={() => onSort(key)} title={`Sort by ${header}`} className={cn("focus-ring inline-flex h-4 items-center gap-[5px] rounded-[2px] hover:text-text-primary", direction !== "none" && "text-text-primary")}>
                  {header}
                  <span data-capture-hide className="inline-flex"><SortIcon direction={direction} /></span>
                </button>
              </div>
            );
          })}
        </div>
        {rows.map((row) => (
          <div key={row.validator.address} role="row" className="contents group/row">
            {columns.map((column) => (
              <div key={column.id} role="cell" className={cn("flex min-h-11 min-w-0 items-center border-t border-border-subtle group-hover/row:bg-surface-2", column.numeric && "mono justify-end whitespace-nowrap")}>
                {column.cell(row)}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
