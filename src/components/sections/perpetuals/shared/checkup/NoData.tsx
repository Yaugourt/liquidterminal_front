import { cn } from "@/lib/utils";

/**
 * The cell of a figure that does not exist: an en dash with the reason in a tooltip and in the accessible name. A
 * blank cell and a 0 both say something false ("nothing here", "zero"), so an unknown figure is always this.
 * To move into the kit: the table primitives should draw it for a `null` cell.
 */
export function NoData({ reason, className }: { reason: string; className?: string }) {
  return (
    <span data-no-data role="img" aria-label={`No data: ${reason}`} title={reason} className={cn("text-text-tertiary", className)}>
      {"–"}
    </span>
  );
}
