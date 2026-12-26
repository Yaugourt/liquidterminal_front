"use client";

import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { PanelSelect } from "@/components/socle/PanelSelect";
import type { PanelStatus } from "@/components/socle/panel-state";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import { DEVELOPMENT_STAGES, type DevelopmentStage, type PublicGoodRow, type PublicGoodsPage, type PublicGoodsQuery, type PublicGoodsSort, type PublicGoodsSummary } from "@/services/projects";
import { CardValue, PhoneCard } from "../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { isoDay, repoText, STAGE_LABEL } from "./labels";

const SORTS: ReadonlyArray<{ value: PublicGoodsSort; label: string }> = [
  { value: "submittedAt", label: "Newest submitted" },
  { value: "name", label: "Name, A to Z" },
];

const columns: DataTableColumn<PublicGoodRow>[] = [
  {
    id: "name",
    header: "Public good",
    width: "minmax(180px,1fr)",
    cell: (row) => (
      <span className="flex min-w-0 flex-col">
        <span className="truncate leading-[18px]">{row.name}</span>
        <span className="truncate text-[12px] leading-4 text-text-secondary">{row.category}</span>
      </span>
    ),
  },
  { id: "stage", header: "Stage", width: "112px", cell: (row) => STAGE_LABEL[row.developmentStatus] },
  {
    id: "repo",
    header: "Code repository",
    width: "minmax(160px,1fr)",
    cell: (row) => (
      <a href={row.githubUrl} target="_blank" rel="noopener noreferrer nofollow" className="focus-ring truncate rounded-[2px] underline decoration-border-strong underline-offset-2">
        {repoText(row.githubUrl)}
      </a>
    ),
  },
  { id: "submitted", header: "Submitted", width: "112px", numeric: true, cell: (row) => <span className="mono">{isoDay(row.submittedAt)}</span> },
];

function Chip({ label, count, pressed, onClick }: { label: string; count?: number; pressed: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "focus-ring inline-flex h-7 items-center gap-1.5 rounded-control border px-2.5 text-[12px] leading-4",
        pressed ? "border-text-primary bg-surface-3 text-text-primary" : "border-border-subtle bg-surface-2 text-text-secondary hover:border-border-strong hover:text-text-primary"
      )}
    >
      <span>{label}</span>
      {count !== undefined && <span className="mono text-text-tertiary">{formatCount(count)}</span>}
    </button>
  );
}

/**
 * The approved public goods, one page of 25 at a time from the back, with its filters. Category and stage chips are
 * the ones the approved entries carry, counted by the back; none is drawn while nothing is approved. The empty state
 * is a line across the panel, never a message centred in an empty table.
 */
export function ListPanel({
  summary,
  page,
  status,
  readAt,
  onRetry,
  query,
  onQuery,
  onSubmit,
}: {
  summary: PublicGoodsSummary | null;
  page: PublicGoodsPage<PublicGoodRow> | null;
  status: PanelStatus;
  readAt: number | null;
  onRetry: () => void;
  query: PublicGoodsQuery;
  onQuery: (patch: Partial<PublicGoodsQuery>) => void;
  onSubmit: () => void;
}) {
  const phone = useIsPhone();
  const approved = summary?.approved ?? null;
  const rows = page?.rows ?? [];
  const pagination = page?.pagination ?? null;
  const filtered = query.search.trim() !== "" || query.category !== null || query.stage !== null;
  const stages = DEVELOPMENT_STAGES.map((stage) => ({ stage, count: summary?.developmentStatus.find((row) => row.status === stage)?.count ?? 0 })).filter((row) => row.count > 0);

  const head =
    approved !== null && approved > 0 ? (
      <div className="flex flex-wrap items-center gap-2 max-[760px]:w-full">
        <PanelSearch value={query.search} onChange={(search) => onQuery({ search })} placeholder="Search a public good" />
        <PanelSelect label="Sort" options={SORTS} value={query.sort} onChange={(sort) => onQuery({ sort: sort as PublicGoodsSort })} />
      </div>
    ) : undefined;

  return (
    <Panel
      id="public-goods-list"
      title="Public goods"
      suffix="code repositories of independent teams"
      control={head}
      controlWraps
      capture={false}
      figures={approved !== null && approved > 0 && <Figures><Figure label="Approved" value={formatCount(approved)} sub="at the read" /></Figures>}
      legend={<Legend items={[{ label: "Approved is not an endorsement" }, { label: "Texts are written by the submitter" }, { label: "In review and rejected are not public" }]} />}
      door={{ label: "Directory", href: "/projects/directory" }}
      source="liquidterminal"
      readAt={readAt}
      status={status}
      onRetry={onRetry}
      skeletonSize={6}
      reserveHeight={260}
    >
      {approved === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <div>
            <p className="text-[14px] font-medium leading-5">No public goods approved yet</p>
            <p className="text-[13px] leading-5 text-text-secondary">A moderator reads each submitted code repository before it appears here.</p>
          </div>
          <button type="button" onClick={onSubmit} className="focus-ring h-9 rounded-control bg-primary-btn px-4 text-[13px] font-semibold text-primary-btn-fg hover:bg-primary-btn-hover max-[760px]:h-11 max-[760px]:w-full">
            Submit a public good
          </button>
        </div>
      ) : (
        <>
          {summary && (summary.categories.length > 1 || stages.length > 1) && (
            <div className="mb-3 space-y-2">
              {summary.categories.length > 1 && (
                <div role="group" aria-label="Category" className="flex flex-wrap gap-1.5">
                  <Chip label="All categories" pressed={query.category === null} onClick={() => onQuery({ category: null })} />
                  {summary.categories.map((row) => (
                    <Chip key={row.category} label={row.category} count={row.count} pressed={query.category === row.category} onClick={() => onQuery({ category: query.category === row.category ? null : row.category })} />
                  ))}
                </div>
              )}
              {stages.length > 1 && (
                <div role="group" aria-label="Stage" className="flex flex-wrap gap-1.5">
                  <Chip label="Every stage" pressed={query.stage === null} onClick={() => onQuery({ stage: null })} />
                  {stages.map(({ stage, count }) => (
                    <Chip key={stage} label={STAGE_LABEL[stage]} count={count} pressed={query.stage === stage} onClick={() => onQuery({ stage: query.stage === stage ? null : (stage as DevelopmentStage) })} />
                  ))}
                </div>
              )}
            </div>
          )}
          {page && rows.length === 0 ? (
            <p className="py-4 text-[13px] text-text-secondary">{filtered ? "No approved public good matches these filters." : "No approved public good on this page."}</p>
          ) : phone ? (
            <ul className="-mx-4 border-y border-border-subtle">
              {rows.map((row) => (
                <PhoneCard
                  key={row.id}
                  head={<span className="min-w-0 truncate">{row.name}</span>}
                  values={[<CardValue key="c" label="Category" value={row.category} words />, <CardValue key="s" label="Stage" value={STAGE_LABEL[row.developmentStatus]} words />, <CardValue key="d" label="Submitted" value={isoDay(row.submittedAt)} />]}
                />
              ))}
            </ul>
          ) : (
            <DataTable caption="Approved public goods" columns={columns} rows={rows} rowId={(row) => String(row.id)} rowHeight={38} />
          )}
          {pagination && pagination.totalPages > 1 && (
            <nav aria-label="Pages of the list" className="mt-3 flex items-center justify-between gap-3 text-[12px] text-text-secondary">
              <button type="button" disabled={pagination.page <= 1} onClick={() => onQuery({ page: pagination.page - 1 })} className="focus-ring h-8 rounded-control border border-border-subtle bg-surface-2 px-3 text-text-primary disabled:cursor-not-allowed disabled:opacity-40 max-[760px]:h-11">
                Previous
              </button>
              <span className="mono">{`Page ${formatCount(pagination.page)} of ${formatCount(pagination.totalPages)}, ${formatCount(pagination.total)} entries`}</span>
              <button type="button" disabled={pagination.page >= pagination.totalPages} onClick={() => onQuery({ page: pagination.page + 1 })} className="focus-ring h-8 rounded-control border border-border-subtle bg-surface-2 px-3 text-text-primary disabled:cursor-not-allowed disabled:opacity-40 max-[760px]:h-11">
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </Panel>
  );
}
