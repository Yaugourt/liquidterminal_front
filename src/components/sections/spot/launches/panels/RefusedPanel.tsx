"use client";

import { memo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotLaunches, SpotRefused } from "@/services/spot";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { shareText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { CountBar } from "../countBar";
import { CAUSE_TEXT, spanDays } from "../model";
import type { SpotLaunchesRead } from "../read";

const pick = (answer: SpotLaunches) => answer.refused;
const EXPECTED = ["liquidterminal"] as const;

export type CauseRow = SpotRefused["causes"][number] & { refused: number };

export const causeRows = (data: SpotRefused): CauseRow[] => data.causes.map((cause) => ({ ...cause, refused: data.refused }));
export const causeShare = (row: CauseRow) => shareText(row.attempts / row.refused);

/** The days the actions cover, `24 Nov to 5 Dec`: not 30 days, and said wherever a figure of the block is. */
export const refusedDays = (data: SpotRefused): string | null => (data.from === null || data.to === null ? null : spanDays(data.from, data.to));

/** The latest purchases of a slot that were refused, and why. */
export const RefusedPanel = memo(function RefusedPanel({ read }: { read: SpotLaunchesRead }) {
  // A phone has no room for the bar beside the name of the cause.
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.refused ?? null;
  const data = block?.data ?? null;
  const days = data ? refusedDays(data) : null;
  const note = block ? blockNote(block) : null;
  const rows = data ? causeRows(data) : [];
  const max = Math.max(1, ...rows.map((row) => row.attempts));
  const claim = data && days && data.attempts > 0 ? `${formatCount(data.refused)} of ${formatCount(data.attempts)} attempts to buy a slot of the spot deploy auction were refused, ${days}.` : undefined;

  const columns: DataTableColumn<CauseRow>[] = [
    { id: "cause", header: "Cause of the refusal", width: phone ? "minmax(0,1fr)" : "minmax(190px,1.4fr)", cell: (row) => <span title={CAUSE_TEXT[row.cause].tip}>{CAUSE_TEXT[row.cause].name}</span> },
    phone
      ? { id: "attempts", header: "Attempts", width: "auto", numeric: true, cell: (row) => formatCount(row.attempts) }
      : { id: "attempts", header: "Attempts", width: "minmax(72px,1fr)", cell: (row) => <CountBar count={row.attempts} max={max} tone="muted" /> },
    { id: "share", header: "Share", width: "minmax(48px,auto)", numeric: true, cell: causeShare },
  ];

  return (
    <Panel
      id="spot-launches-refused"
      title="Refused purchases"
      suffix={days ?? undefined}
      capture={{ filename: "spot-launch-refusals", claim }}
      figures={
        data && (
          <Figures>
            <Figure label="Attempts" value={formatCount(data.attempts)} sub="to buy a slot" />
            <Figure label="Refused" size="sm" value={formatCount(data.refused)} sub={data.attempts > 0 ? `${shareText(data.refused / data.attempts)} of attempts` : ""} />
          </Figures>
        )
      }
      legend={<Legend className="!whitespace-normal" items={[...(data ? [{ label: `Among the ${formatCount(data.actions)} latest deploy actions${days ? `, ${days}` : ""}` }] : []), ...(note ? [{ label: note }] : [])]} />}
      skeletonSize={3}
      reserveHeight={180}
      {...state}
    >
      {data &&
        (rows.length === 0 ? (
          <p className="text-[13px] leading-5 text-text-secondary">{data.attempts === 0 ? "No purchase of a slot among these actions" : "No attempt was refused"}</p>
        ) : (
          // Centred in what the panel beside leaves, so a longer neighbour does not leave one hole under the table.
          <div className="flex flex-1 flex-col justify-center">
            <DataTable caption="Refused purchases by cause" columns={columns} rows={rows} rowId={(row) => row.cause} rowHeight={32} />
          </div>
        ))}
    </Panel>
  );
});
