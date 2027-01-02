/**
 * On the box around a `DataTable`: its rows share the height the panel has left beside its neighbour, so both end on one
 * line with no empty space: from `--rh` up, each as tall as the others. A Capture image keeps the plain row height.
 * To move into the kit.
 */
export const FILL_ROWS =
  "flex min-w-0 flex-1 flex-col [&>div]:flex [&>div]:flex-1 [&>div]:flex-col [&>div>div]:flex [&>div>div]:flex-1 [&>div>div]:flex-col [&_[role=table]]:flex-1 [&_[role=table]]:!items-stretch [&_[role=table]]:[grid-template-rows:auto] [&_[role=table]]:[grid-auto-rows:minmax(var(--rh),1fr)] [&_[role=cell]]:!h-auto [[data-capture-frame]_&_[role=table]]:[grid-auto-rows:var(--rh)]";
