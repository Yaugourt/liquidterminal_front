"use client";

import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { ProjectsBatch, ProjectsBatches, ProjectsOverview } from "@/services/projects";
import { pctText } from "../../../hip3/shared/labels";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dayText, projectsText } from "../../shared/labels";
import { largestDays, shareOf } from "../model";
import type { ProjectsRead } from "../read";

const pick = (answer: ProjectsOverview) => answer.batches;
const EXPECTED = ["liquidterminal"] as const;
const isEmpty = (data: ProjectsBatches) => data.rows.length === 0;

/**
 * When rows were added to the directory, by creation day, the newest first. The directory grows in batches (an import
 * writes a hundred rows in a minute), so a day is a batch, not a launch, and the page draws no growth curve. It replaces
 * the list of the ten newest rows, which all carried the same day in an arbitrary order.
 */
export function BatchesPanel({ read }: { read: ProjectsRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.batches.data ?? null;
  const listed = read.data?.glance.data?.listed ?? null;
  const last = data?.rows[0] ?? null;
  const largest = data ? largestDays(data) : null;
  const largestShare = largest ? shareOf(largest.added, listed) : null;

  const columns: DataTableColumn<ProjectsBatch>[] = [
    { id: "day", header: "Created on", width: "minmax(0,1fr)", cell: (row) => <span className="mono">{dayText(row.day)}</span> },
    { id: "added", header: "Projects added", width: "112px", numeric: true, cell: (row) => formatCount(row.added) },
    { id: "share", header: "Of listed", width: "72px", numeric: true, cell: (row) => pctText(shareOf(row.added, listed)) },
  ];
  const claim = last ? `The last batch of the directory: ${projectsText(last.added)} added on ${dayText(last.day)}.` : undefined;

  return (
    <Panel
      id="projects-batches"
      title="Added to the directory"
      suffix="by creation day"
      capture={{ filename: "projects-added", claim }}
      figures={
        data &&
        last && (
          <Figures>
            <Figure label="Last batch" value={dayText(last.day)} word sub={projectsText(last.added)} />
            <Figure label="Creation days" size="sm" value={formatCount(data.days)} sub="over the whole list" />
            {largest && largest.days > 1 && <Figure label={`The ${formatCount(largest.days)} largest days`} size="sm" value={formatCount(largest.added)} sub={largestShare === null ? undefined : `${pctText(largestShare)} of projects listed`} />}
          </Figures>
        )
      }
      legend={<Legend items={[{ label: data && data.days > data.rows.length ? `The ${formatCount(data.rows.length)} newest of ${formatCount(data.days)} days` : "Newest first" }, { label: "A day is a batch, not a launch" }]} />}
      door={{ label: "Directory", href: "/projects/directory" }}
      emptyLabel="No project is listed"
      skeletonSize={8}
      reserveHeight={300}
      {...state}
    >
      <DataTable caption="Projects added to the directory, by creation day" columns={columns} rows={data?.rows ?? []} rowId={(row) => row.day} rowHeight={38} emptyLabel="No project is listed" />
    </Panel>
  );
}
