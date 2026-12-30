"use client";

import { useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { usePanelView } from "@/components/socle/PanelView";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { ProjectsByCategory, ProjectsCategoryRow, ProjectsOverview } from "@/services/projects";
import { pctText } from "../../../hip3/shared/labels";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { shareOf, sortCategories, type CategoryOrder } from "../model";
import type { ProjectsRead } from "../read";

const pick = (answer: ProjectsOverview) => answer.byCategory;
const EXPECTED = ["liquidterminal"] as const;
const isEmpty = (data: ProjectsByCategory) => data.rows.length === 0;
const ORDERS: ReadonlyArray<{ value: CategoryOrder; label: string }> = [
  { value: "projects", label: "Projects" },
  { value: "label", label: "A to Z" },
];

/** The bars half a page has room for. */
const CHART_ROWS = 15;
/** Two columns of rows from this width of the panel's box; under it, one. */
const TWO_COLUMNS_FROM = 880;
/** A bar narrower than this many px is not drawn: the count says it (no 1 px bar for a small category). */
const MIN_BAR_PX = 6;
/** The four tracks of a category line: label, bar, count, share. A bar list, not a table: the bar takes the room left, more of it in a narrow box. */
const LINE_TRACKS = { gridTemplateColumns: "minmax(96px,160px) minmax(0,1fr) 56px 56px" } as const;
const NARROW_TRACKS = { gridTemplateColumns: "116px minmax(0,1fr) 48px 44px" } as const;
const NARROW_UNDER = 420;

function CategoryList({ rows, max, listed, barWidth, narrow }: { rows: readonly ProjectsCategoryRow[]; max: number; listed: number | null; barWidth: number; narrow: boolean }) {
  const tracks = narrow ? NARROW_TRACKS : LINE_TRACKS;
  return (
    <ul className="min-w-0">
      <li aria-hidden style={tracks} className="grid gap-x-3 pb-1.5 text-[12px] leading-4 text-text-secondary">
        <span>Category</span>
        <span />
        <span className="text-right">Projects</span>
        <span className="text-right">Share</span>
      </li>
      {rows.map((row) => {
        const px = max > 0 ? (row.projects / max) * barWidth : 0;
        const share = shareOf(row.projects, listed);
        return (
          <li key={row.label} style={tracks} className="grid h-8 items-center gap-x-3 border-t border-border-subtle text-[13px]">
            <span className="truncate" title={row.label}>
              {row.label}
            </span>
            <span className="flex h-2 min-w-0 items-center" aria-hidden>
              {px >= MIN_BAR_PX && <i className="block h-2 rounded-[2px] bg-series-1" style={{ width: `${(row.projects / max) * 100}%` }} />}
            </span>
            <span className="mono text-right">{formatCount(row.projects)}</span>
            <span className="mono text-right text-text-secondary">{share === null ? "" : pctText(share)}</span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The rows of the directory by category, the largest first or A to Z (one switch, nothing is read again). A row with
 * two categories counts in both, so the shares do not add up to 100 %. A category is a label of the list: no
 * definition is written for any yet, and the page does not invent one. The head figures live in the ribbon. In Charts,
 * where it has half the page, the largest ones; in Tables, a table.
 */
export function CategoriesPanel({ read }: { read: ProjectsRead }) {
  const [order, setOrder] = useState<CategoryOrder>("projects");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.byCategory.data ?? null;
  const listed = read.data?.glance.data?.listed ?? null;
  const view = usePanelView();
  const all = useMemo(() => (data ? sortCategories(data.rows, order) : []), [data, order]);
  // The largest ones whatever the order asked for: A to Z orders them, it does not choose them.
  const rows = useMemo(() => (data && view === "charts" ? sortCategories(sortCategories(data.rows, "projects").slice(0, CHART_ROWS), order) : all), [data, view, order, all]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const twoColumns = boxWidth >= TWO_COLUMNS_FROM && rows.length > 8;
  const max = rows.reduce((top, row) => Math.max(top, row.projects), 0);
  // The bar track is what is left of a column once the label and the two figures are placed.
  const columnWidth = twoColumns ? (boxWidth - 40) / 2 : boxWidth;
  const narrow = columnWidth < NARROW_UNDER;
  const barWidth = Math.max(0, columnWidth - (narrow ? 116 + 48 + 44 : 160 + 56 + 56) - 36);
  const half = Math.ceil(rows.length / 2);
  const columns: DataTableColumn<ProjectsCategoryRow>[] = [
    { id: "label", header: "Category", width: "minmax(0,1fr)", cell: (row) => row.label },
    { id: "projects", header: "Projects", width: "80px", numeric: true, cell: (row) => formatCount(row.projects) },
    { id: "share", header: "Of listed", width: "72px", numeric: true, cell: (row) => pctText(shareOf(row.projects, listed)) },
  ];
  const top = data ? sortCategories(data.rows, "projects")[0] : undefined;
  const claim = top && listed ? `${top.label} is the largest category of the directory: ${formatCount(top.projects)} of ${formatCount(listed)} projects listed.` : undefined;

  return (
    <Panel
      id="projects-categories"
      title="Projects by category"
      suffix="rows listed"
      control={<PanelSegment label="Order" options={ORDERS} value={order} onChange={setOrder} />}
      capture={{ filename: "projects-by-category", claim }}
      legend={<Legend items={[{ label: order === "projects" ? "Sorted by number of projects" : "Sorted A to Z" }, ...(rows.length < all.length ? [{ label: `The ${rows.length} largest of ${formatCount(all.length)}` }] : []), { label: "A project with two categories counts in both" }, { label: "No definition is written for a category" }]} />}
      door={{ label: "Directory", href: "/projects/directory" }}
      emptyLabel="No category is used"
      skeletonSize={12}
      reserveHeight={420}
      {...state}
    >
      <div ref={boxRef} className="min-w-0">
        {view === "tables" ? (
          <DataTable caption="Projects by category" columns={columns} rows={all} rowId={(row) => row.label} rowHeight={32} pageSize={10} captureRows={10} />
        ) : twoColumns ? (
          <div className="grid grid-cols-2 gap-x-10">
            <CategoryList rows={rows.slice(0, half)} max={max} listed={listed} barWidth={barWidth} narrow={narrow} />
            <CategoryList rows={rows.slice(half)} max={max} listed={listed} barWidth={barWidth} narrow={narrow} />
          </div>
        ) : (
          <CategoryList rows={rows} max={max} listed={listed} barWidth={barWidth} narrow={narrow} />
        )}
      </div>
    </Panel>
  );
}
