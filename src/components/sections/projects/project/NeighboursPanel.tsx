"use client";

import Link from "next/link";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { ProjectNeighbours, ProjectPage } from "@/services/projects";
import type { ReadState } from "../../perpetuals/shared/read";
import { useBlockPanel } from "../../perpetuals/shared/useBlockPanel";
import { dayText } from "../shared/labels";
import { ProjectMark } from "../shared/ProjectMark";

const pick = (answer: ProjectPage) => answer.neighbours;
const EXPECTED = ["liquidterminal"] as const;
type Neighbour = ProjectNeighbours["rows"][number];

const columns: DataTableColumn<Neighbour>[] = [
  {
    id: "project",
    header: "Project",
    width: "minmax(0,1fr)",
    cell: (row) => (
      <span className="flex min-w-0 items-center gap-2.5">
        <ProjectMark title={row.title} logo={row.logo} />
        <Link href={`/projects/${row.slug}`} className="focus-ring truncate rounded-[2px] hover:underline">
          {row.title}
        </Link>
      </span>
    ),
  },
  { id: "day", header: "Import day", width: "112px", numeric: true, cell: (row) => <span className="mono">{dayText(row.addedDay)}</span> },
];

/**
 * The newest rows of the same category, this one left out, and the door to all of them in the Directory. Newest
 * first, so the list is not always the names starting with A. `most`: as many as the panel beside it has room for.
 */
export function NeighboursPanel({ read, most = 5 }: { read: ReadState<ProjectPage>; most?: number }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data: ProjectNeighbours) => data.total === 0 });
  const data = read.data?.neighbours.data ?? null;
  const category = data?.category ?? null;
  const rows = data?.rows.slice(0, most) ?? [];
  return (
    <Panel
      id="project-neighbours"
      title="Same category"
      suffix={category ? `${category}, the newest rows` : "no category"}
      capture={false}
      legend={data && <Legend items={[{ label: `${formatCount(rows.length)} of ${formatCount(data.total)} other rows in ${category}` }]} />}
      door={category ? { label: `All ${formatCount(data?.total ?? 0)} in the Directory`, href: `/projects/directory?category=${encodeURIComponent(category)}&sort=added` } : undefined}
      emptyLabel={category ? "No other row in this category" : "This row has no category"}
      skeletonSize={most}
      reserveHeight={most > 5 ? 380 : 220}
      {...state}
    >
      {data && <DataTable caption={`Other projects in ${category ?? "no category"}`} columns={columns} rows={rows} rowId={(row) => row.slug} rowHeight={32} />}
    </Panel>
  );
}
