import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The layouts a row of panels may take (DS: the size follows the quantity of
 * data). All of them put the panels at the same height, one gutter apart, and
 * stack on one column under 901 px.
 *
 * - `full`: one panel, the whole width (a ribbon, a table of 8 columns or more).
 * - `halves`: two equal panels of the same shape.
 * - `thirds`: three equal compact tables (4 columns at most).
 * - `main-side`: a wide drawing and a 400 px list (360 px under 1321 px).
 */
export type PanelRowVariant = "full" | "halves" | "thirds" | "main-side";

const VARIANT_CLASS: Record<PanelRowVariant, string> = {
  full: "grid-cols-1",
  halves: "grid-cols-2 max-[900px]:grid-cols-1",
  thirds: "grid-cols-3 max-[900px]:grid-cols-1 max-[1180px]:[&_[data-panel-foot]]:flex-col max-[1180px]:[&_[data-panel-foot]]:items-start max-[1180px]:[&_[data-panel-foot]]:gap-0",
  "main-side": "grid-cols-[minmax(0,1fr)_var(--col-side)] [--col-side:400px] max-[1320px]:[--col-side:360px] max-[900px]:grid-cols-1",
};

/** One row of a rebuilt page: the panels of the row side by side, as `variant` says. */
export function PanelRow({ variant = "full", className, children }: { variant?: PanelRowVariant; className?: string; children: ReactNode }) {
  return <div className={cn("grid items-stretch gap-[var(--page-gut)]", VARIANT_CLASS[variant], className)}>{children}</div>;
}

/**
 * The column of rows of a rebuilt page. The shell renders such a page flush
 * (no padding of its own, see `isFlushPath`), so this gives the side margin
 * and the gutter between rows: 20 px and 12 px, 16 px under 1181 px, 12 px and
 * 8 px on a phone.
 */
export function PanelStack({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("flex flex-col gap-[var(--page-gut)] px-[var(--page-px)] pb-[var(--page-gut)] pt-[var(--page-gut)]", className)}>{children}</div>;
}
