import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { RowVariant } from "./panel-board-layout";

/**
 * The layouts a row of panels may take (DS: the size follows the quantity of
 * data). The panels sit one gutter apart and stack on one column under 901 px.
 * By default they share the row's height; `align="start"` lets each panel keep
 * its own height, for a row whose panels hold unequal amounts of data (a short
 * panel stretched to a tall neighbour shows an empty band inside it).
 *
 * - `full`: one panel, the whole width (a ribbon, a table of 8 columns or more).
 * - `halves`: two equal panels of the same shape.
 * - `thirds`: three equal compact tables (4 columns at most).
 * - `main-side`: a wide drawing and a 400 px list (360 px under 1321 px).
 */
export type PanelRowVariant = RowVariant;

/** In a third of a page under 1181 px, the foot of a panel is written on two lines. */
export const THIRDS_FOOT = "max-[1180px]:[&_[data-panel-foot]]:flex-col max-[1180px]:[&_[data-panel-foot]]:items-start max-[1180px]:[&_[data-panel-foot]]:gap-0";

/** In a row, the box of a panel that failed or is empty keeps the height of its message, at the top, whatever its neighbour. */
export const SHORT_PANEL = "has-[[data-short]]:self-start";
/** The same for the direct children of a `PanelRow`. */
const SHORT_CHILD = "[&>[data-short]]:self-start [&>:has([data-short])]:self-start";

const VARIANT_CLASS: Record<PanelRowVariant, string> = {
  full: "grid-cols-1",
  halves: "grid-cols-2 max-[900px]:grid-cols-1",
  thirds: `grid-cols-3 max-[900px]:grid-cols-1 ${THIRDS_FOOT}`,
  "main-side": "grid-cols-[minmax(0,1fr)_var(--col-side)] [--col-side:400px] max-[1320px]:[--col-side:360px] max-[900px]:grid-cols-1",
};

/** One row of a rebuilt page: the panels of the row side by side, as `variant` says. */
export function PanelRow({ variant = "full", align = "stretch", className, style, children }: { variant?: PanelRowVariant; align?: "stretch" | "start"; className?: string; style?: CSSProperties; children: ReactNode }) {
  return <div style={style} className={cn("grid gap-[var(--page-gut)]", align === "start" ? "items-start" : "items-stretch", SHORT_CHILD, VARIANT_CLASS[variant], className)}>{children}</div>;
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
