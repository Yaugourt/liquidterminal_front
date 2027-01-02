import { cn } from "@/lib/utils";
import { pctText, type CapUse, type DebtRoom } from "../model";

/** Below this share the bar of a cap would be under 2 px: the cell keeps the figure and draws no bar. */
const BAR_WIDTH = 44;
const MIN_BAR_PX = 2;

/**
 * The share of a documented cap in use: the figure, and a short bar when it is wide enough to read. A share too small
 * to draw gets no bar at all, never a hairline that reads as "something".
 */
export function CapCell({ use }: { use: CapUse }) {
  const px = Math.min(1, use.share) * BAR_WIDTH;
  return (
    <span className="inline-flex items-center justify-end gap-2" title={`Of the global cap of ${use.cap.toLocaleString("en-US")} the documentation gives`}>
      {px >= MIN_BAR_PX && (
        <span aria-hidden style={{ width: BAR_WIDTH }} className="relative inline-block h-1.5 rounded-[1px] bg-border-subtle">
          <i style={{ width: px }} className="absolute inset-y-0 left-0 block rounded-[1px] bg-series-1" />
        </span>
      )}
      <span>{pctText(use.share)}</span>
    </span>
  );
}

/** A reserve's name with its role under it, quiet. */
export function ReserveName({ name, role }: { name: string; role: "lent" | "collateral" }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="truncate font-medium leading-[18px]">{name}</span>
      <span className="truncate text-[12px] leading-4 text-text-secondary">{role === "lent" ? "Lent and borrowed" : "Collateral"}</span>
    </span>
  );
}

/** Debt as a share of the collateral, on a track that goes from nothing to all of it, with a mark at the limit. */
export function DebtBar({ room, className }: { room: DebtRoom; className?: string }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-2", className)} title={room.limit === null ? undefined : `Loan-to-value limit of this collateral: ${pctText(room.limit)}`}>
      <span aria-hidden data-chart="pm-debt" className="relative block h-1.5 min-w-[48px] flex-1 rounded-[1px] bg-border-subtle">
        <i style={{ width: `${(Math.min(1, room.used) * 100).toFixed(1)}%` }} className="absolute inset-y-0 left-0 block rounded-[1px] bg-series-1" />
        {room.limit !== null && <i style={{ left: `${(room.limit * 100).toFixed(1)}%` }} className="absolute -inset-y-1 block w-0.5 -translate-x-1/2 bg-text-primary" />}
      </span>
      <span className="mono w-[46px] shrink-0 text-right">{pctText(room.used)}</span>
      {room.limit !== null && <span className="sr-only">{`, limit ${pctText(room.limit)}`}</span>}
    </span>
  );
}
