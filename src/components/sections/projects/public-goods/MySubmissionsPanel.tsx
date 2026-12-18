"use client";

import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Panel } from "@/components/socle/Panel";
import type { PanelStatus } from "@/components/socle/panel-state";
import { cn } from "@/lib/utils";
import type { OwnPublicGood, PublicGoodsPage } from "@/services/projects";
import { CardValue, PhoneCard } from "../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { Gap } from "../shared/Gap";
import { isoDay, REVIEW_LABEL } from "./labels";

const reasonCell = (row: OwnPublicGood) =>
  row.status === "REJECTED" ? row.rejectionReason ? <span className="text-[13px] leading-5">{row.rejectionReason}</span> : <Gap text="no reason written" /> : row.status === "PENDING" ? <Gap text="waiting for a moderator" /> : <Gap text="listed" />;

const statusCell = (row: OwnPublicGood) => <span className={cn(row.status === "REJECTED" && "text-down", row.status === "APPROVED" && "text-up")}>{REVIEW_LABEL[row.status]}</span>;

const columns: DataTableColumn<OwnPublicGood>[] = [
  { id: "name", header: "Entry", width: "minmax(160px,1fr)", cell: (row) => <span className="truncate">{row.name}</span> },
  { id: "status", header: "Review", width: "104px", cell: statusCell },
  { id: "reason", header: "Moderator's answer", width: "minmax(200px,1.4fr)", cell: reasonCell },
  { id: "submitted", header: "Submitted", width: "112px", numeric: true, cell: (row) => <span className="mono">{isoDay(row.submittedAt)}</span> },
];

/**
 * The visitor's own entries and where each one stands. A refusal shows the reason the moderator wrote for the
 * submitter; the moderator's internal notes never reach this page (Q290).
 */
export function MySubmissionsPanel({ page, status, readAt, onRetry, onSubmit }: { page: PublicGoodsPage<OwnPublicGood> | null; status: PanelStatus; readAt: number | null; onRetry: () => void; onSubmit: () => void }) {
  const phone = useIsPhone();
  const rows = page?.rows ?? [];
  return (
    <Panel id="public-goods-mine" title="My submissions" suffix="only you see this list" capture={false} source="liquidterminal" readAt={readAt} status={status} onRetry={onRetry} skeletonSize={3} reserveHeight={160}>
      {page && rows.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-text-secondary">You have not submitted a public good yet.</p>
          <button type="button" onClick={onSubmit} className="focus-ring h-9 rounded-control border border-border-subtle bg-surface-2 px-4 text-[13px] hover:border-border-strong max-[760px]:h-11 max-[760px]:w-full">
            Submit a public good
          </button>
        </div>
      ) : phone ? (
        <ul className="-mx-4 border-y border-border-subtle">
          {rows.map((row) => (
            <PhoneCard key={row.id} head={<span className="min-w-0 truncate">{row.name}</span>} values={[<CardValue key="s" label="Review" value={statusCell(row)} words />, <CardValue key="r" label="Answer" value={reasonCell(row)} words />]} />
          ))}
        </ul>
      ) : (
        <DataTable caption="My public goods" columns={columns} rows={rows} rowId={(row) => String(row.id)} rowHeight={38} />
      )}
    </Panel>
  );
}
