"use client";

import { useMemo, useState } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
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

/** Two columns of rows from this width of the panel's box; under it, one. */
const TWO_COLUMNS_FROM = 880;
/** A bar narrower than this many px is not drawn: the count says it (no 1 px bar for a small category). */
const MIN_BAR_PX = 6;
/** The four tracks of a category line: label, bar, count, share. A bar list, not a table: the bar takes the room left. */
const LINE_TRACKS = { gridTemplateColumns: "minmax(96px,160px) minmax(0,1fr) 56px 56px" } as const;

function CategoryList({ rows, max, listed, barWidth }: { rows: readonly ProjectsCategoryRow[]; max: number; listed: number | null; barWidth: number }) {
  return (
    <ul className="min-w-0">
      <li aria-hidden style={LINE_TRACKS} className="grid gap-x-3 pb-1.5 text-[12px] leading-4 text-text-secondary">
        <span>Category</span>
        <span />
        <span className="text-right">Projects</span>
        <span className="text-right">Share</span>
      </li>
      {rows.map((row) => {
        const px = max > 0 ? (row.projects / max) * barWidth : 0;
        const share = shareOf(row.projects, listed);
        return (
          <li key={row.label} style={LINE_TRACKS} className="grid h-8 items-center gap-x-3 border-t border-border-subtle text-[13px]">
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
 * definition is written for any yet, and the page does not invent one. The head figures live in the ribbon.
 */
export function CategoriesPanel({ read }: { read: ProjectsRead }) {
  const [order, setOrder] = useState<CategoryOrder>("projects");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.byCategory.data ?? null;
  const listed = read.data?.glance.data?.listed ?? null;
  const rows = useMemo(() => (data ? sortCategories(data.rows, order) : []), [data, order]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const twoColumns = boxWidth >= TWO_COLUMNS_FROM && rows.length > 8;
  const max = rows.reduce((top, row) => Math.max(top, row.projects), 0);
  // The bar track is what is left of a column once the label and the two figures are placed.
  const columnWidth = twoColumns ? (boxWidth - 40) / 2 : boxWidth;
  const barWidth = Math.max(0, columnWidth - 160 - 56 - 56 - 36);
  const half = Math.ceil(rows.length / 2);
  const top = data ? sortCategories(data.rows, "projects")[0] : undefined;
  const claim = top && listed ? `${top.label} is the largest category of the directory: ${formatCount(top.projects)} of ${formatCount(listed)} projects listed.` : undefined;

  return (
    <Panel
      id="projects-categories"
      title="Projects by category"
      suffix="rows listed"
      control={<PanelSegment label="Order" options={ORDERS} value={order} onChange={setOrder} />}
      capture={{ filename: "projects-by-category", claim }}
      legend={<Legend items={[{ label: order === "projects" ? "Sorted by number of projects" : "Sorted A to Z" }, { label: "A project with two categories counts in both" }, { label: "No definition is written for a category" }]} />}
      door={{ label: "Directory", href: "/projects/directory" }}
      emptyLabel="No category is used"
      skeletonSize={12}
      reserveHeight={420}
      {...state}
    >
      <div ref={boxRef} className="min-w-0">
        {twoColumns ? (
          <div className="grid grid-cols-2 gap-x-10">
            <CategoryList rows={rows.slice(0, half)} max={max} listed={listed} barWidth={barWidth} />
            <CategoryList rows={rows.slice(half)} max={max} listed={listed} barWidth={barWidth} />
          </div>
        ) : (
          <CategoryList rows={rows} max={max} listed={listed} barWidth={barWidth} />
        )}
      </div>
    </Panel>
  );
}
