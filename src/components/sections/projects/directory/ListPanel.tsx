"use client";

import Link from "next/link";
import { useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { PanelSelect } from "@/components/socle/PanelSelect";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { CatalogueRow, DirectoryList, DirectorySort, ProjectsDirectory } from "@/services/projects";
import { fitColumns, track, type FitColumn } from "../../hip3/shared/fitColumns";
import { CardValue, PhoneCard } from "../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import type { ReadState } from "../../perpetuals/shared/read";
import { useBlockPanel } from "../../perpetuals/shared/useBlockPanel";
import { ChangeCell, IndexCell } from "../shared/IndexCell";
import { dayText, INDEX_LABEL, weekNote } from "../shared/labels";
import { ProjectLinks } from "../shared/ProjectLinks";
import { ProjectMark } from "../shared/ProjectMark";

const pick = (answer: ProjectsDirectory) => answer.list;
const EXPECTED = ["liquidterminal"] as const;

const SORTS: ReadonlyArray<{ value: DirectorySort; label: string }> = [
  { value: "name", label: "Name, A to Z" },
  { value: "added", label: "Import day, newest first" },
  { value: "category", label: "Category, A to Z" },
  { value: "tvl", label: "TVL on Hyperliquid, high to low" },
];

const SORT_SUFFIX: Record<DirectorySort, string> = { name: "by name, A to Z", added: "by import day, newest first", category: "by category, A to Z", tvl: "by TVL on Hyperliquid" };

/** The name of a row, its categories and ticker under it, linking to its page. */
function ProjectCell({ row }: { row: CatalogueRow }) {
  const sub = [row.categories.join(", ") || "no category", row.ticker].filter(Boolean).join(" · ");
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <ProjectMark title={row.title} logo={row.logo} />
      <span className="flex min-w-0 flex-col">
        <Link href={`/projects/${row.slug}`} className="focus-ring truncate rounded-[2px] leading-[18px] hover:underline">
          {row.title}
        </Link>
        <span className="truncate text-[12px] leading-4 text-text-secondary">{sub}</span>
      </span>
    </span>
  );
}

/** The import day of a row and how many rows share it, written, not on hover: a day is a batch, not a launch. */
function ImportCell({ row }: { row: CatalogueRow }) {
  return (
    <span className="flex flex-col leading-[18px]">
      <span className="mono">{dayText(row.addedDay)}</span>
      <span className="text-[12px] leading-4 text-text-secondary">{row.addedSameDay > 1 ? `one of ${formatCount(row.addedSameDay)} rows` : "alone that day"}</span>
    </span>
  );
}

/** Previous, the page, next: the back pages, the client never holds the whole list. */
function Pager({ list, onPage }: { list: DirectoryList; onPage: (page: number) => void }) {
  if (list.pages <= 1) return null;
  const first = (list.page - 1) * list.limit + 1;
  const last = Math.min(list.total, list.page * list.limit);
  const button = "focus-ring h-8 rounded-control border border-border-subtle bg-surface-2 px-3 text-[12px] text-text-primary hover:border-border-strong disabled:cursor-not-allowed disabled:opacity-40 max-[760px]:h-11";
  return (
    <nav aria-label="Pages of the list" className="mt-3 flex items-center justify-between gap-3 text-[12px] text-text-secondary">
      <button type="button" className={button} disabled={list.page <= 1} onClick={() => onPage(list.page - 1)}>
        Previous
      </button>
      <span className="mono">{`${formatCount(first)} to ${formatCount(last)} of ${formatCount(list.total)}`}</span>
      <button type="button" className={button} disabled={list.page >= list.pages} onClick={() => onPage(list.page + 1)}>
        Next
      </button>
    </nav>
  );
}

/**
 * The rows of the Directory that match the filters, one page at a time, in the order chosen. The figures of the index
 * sit in one column, value on Hyperliquid with the fees under it; a row without one says why in the cell. On a phone a
 * row is a card: name and links, then the import day and the index.
 */
export function ListPanel({
  read,
  search,
  onSearch,
  sort,
  onSort,
  onPage,
}: {
  read: ReadState<ProjectsDirectory>;
  search: string;
  onSearch: (q: string) => void;
  sort: DirectorySort;
  onSort: (sort: DirectorySort) => void;
  onPage: (page: number) => void;
}) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: () => false });
  const list = read.data?.list.data ?? null;
  const rows = useMemo(() => list?.rows ?? [], [list]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();

  const columns = useMemo(() => {
    const all: FitColumn<CatalogueRow>[] = [
      { id: "project", header: "Project", width: track(200, true), need: 200, fold: 0, cell: (row) => <ProjectCell row={row} /> },
      { id: "links", header: "Website and links", width: track(180), need: 180, fold: 3, cell: (row) => <ProjectLinks row={row} /> },
      { id: "added", header: "Import day", width: track(120), need: 120, fold: 2, cell: (row) => <ImportCell row={row} /> },
      { id: "index", header: "TVL on Hyperliquid", width: track(140), need: 140, fold: 0, numeric: true, cell: (row) => <IndexCell index={row.index} /> },
      { id: "change", header: "7 days", width: track(96), need: 96, fold: 1, numeric: true, cell: (row) => <ChangeCell index={row.index} /> },
    ];
    // A page without any index figure folds the 7-day column: the TVL cell already says why for each row.
    const anyFigure = rows.some((row) => row.index.state === "figures");
    return fitColumns(anyFigure ? all : all.filter((column) => column.id !== "change"), boxWidth);
  }, [boxWidth, rows]);

  const head = (
    <div className="flex flex-wrap items-center gap-2 max-[760px]:w-full">
      <PanelSearch value={search} onChange={onSearch} placeholder="Search a project" />
      <PanelSelect label="Sort" options={SORTS} value={sort} onChange={(value) => onSort(value as DirectorySort)} />
    </div>
  );

  const indexAt = read.data?.asOf.indexAt ?? null;
  const week = phone || !columns.some((column) => column.id === "change") ? null : weekNote(list?.change7dTo);
  const emptyText = list && list.query ? `No row matches "${list.query}" with these filters` : "No row matches these filters";

  return (
    <Panel
      id="projects-directory-list"
      title="Projects"
      suffix={SORT_SUFFIX[sort]}
      control={head}
      controlWraps
      capture={false}
      figures={
        list && (
          <Figures>
            <Figure label="Projects shown" value={formatCount(list.total)} sub={`of ${formatCount(list.listed)} listed`} />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "A list, not a ranking" }, { label: `TVL and fees: ${INDEX_LABEL.toLowerCase()}, on Hyperliquid${indexAt === null ? "" : `, read ${formatReadTime(indexAt, "stamp")}`}` }, ...(week ? [{ label: week }] : []), { label: "Import day: when the row entered the list" }]} />}
      door={{ label: "Overview", href: "/projects" }}
      emptyLabel="No project is listed"
      skeletonSize={10}
      reserveHeight={600}
      {...state}
    >
      {list && rows.length === 0 ? (
        <p className="py-6 text-[13px] text-text-secondary">{emptyText}</p>
      ) : phone ? (
        <ul className="-mx-4 border-y border-border-subtle">
          {rows.map((row) => (
            <PhoneCard
              key={row.id}
              head={<ProjectCell row={row} />}
              values={[
                <CardValue key="l" label="Links" value={<ProjectLinks row={row} />} words />,
                <CardValue key="a" label="Import day" value={<ImportCell row={row} />} words />,
                <CardValue key="i" label="TVL on Hyperliquid" value={<IndexCell index={row.index} align="left" />} words />,
              ]}
            />
          ))}
        </ul>
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption="Projects of the directory" columns={columns} rows={rows} rowId={(row) => String(row.id)} rowHeight={38} emptyLabel={emptyText} />
        </div>
      )}
      {list && <Pager list={list} onPage={onPage} />}
    </Panel>
  );
}
