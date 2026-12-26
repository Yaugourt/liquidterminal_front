"use client";

import { memo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotLaunches, SpotLaunchWindow, SpotOutcomeWindow } from "@/services/spot";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { spotDoor } from "../../shared/doors";
import { shareText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { CountBar } from "../countBar";
import { OUTCOMES, spanDays, stampText, WINDOW_LABEL, windowStart } from "../model";
import type { SpotLaunchesRead } from "../read";

const pick = (answer: SpotLaunches) => answer.outcomes;
const EXPECTED = ["hyperliquid", "liquidterminal"] as const;
const WINDOWS = (Object.keys(WINDOW_LABEL) as SpotLaunchWindow[]).map((value) => ({ value, label: WINDOW_LABEL[value] }));

export interface OutcomeRow {
  id: string;
  label: string;
  tip: string;
  tokens: number;
  of: number;
}

export const outcomeRows = (window: SpotOutcomeWindow): OutcomeRow[] => OUTCOMES.map((outcome) => ({ id: outcome.id, label: outcome.label, tip: outcome.tip, tokens: window[outcome.count], of: window.tokens }));

export const outcomeShare = (row: OutcomeRow) => (row.of === 0 || row.tokens === 0 ? <NoData reason="No token in this state" /> : shareText(row.tokens / row.of));

/** The sales of a window that no token is tied to, in words; null when there is none. */
export const unmatchedText = (window: SpotOutcomeWindow): string | null =>
  window.unmatched === 0 ? null : `${formatCount(window.unmatched)} ${window.unmatched === 1 ? "sale" : "sales"} with no listed token ${window.unmatched === 1 ? "is" : "are"} not counted`;

/** What became of the tokens sold in a window, as the market shows them at the read. */
export const OutcomesPanel = memo(function OutcomesPanel({ read }: { read: SpotLaunchesRead }) {
  const [window, setWindow] = useState<SpotLaunchWindow>("30d");
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.outcomes ?? null;
  const data = block?.data?.windows.find((entry) => entry.window === window) ?? null;
  const asOf = read.data?.asOf ?? 0;
  const note = block ? blockNote(block) : null;
  const rows = data ? outcomeRows(data) : [];
  const max = Math.max(1, ...rows.map((row) => row.tokens));
  const got = data ? data.trading + data.noTrade : 0;
  const period = window === "30d" || window === "90d" ? `sold ${spanDays(windowStart(window, asOf), asOf)}` : `${WINDOW_LABEL[window]}`;
  const unmatched = data ? unmatchedText(data) : null;
  const claim = data && data.tokens > 0 ? `Of ${formatCount(data.tokens)} tokens sold at the spot deploy auction (${period}), ${formatCount(got)} have a pair and ${formatCount(data.trading)} traded in the 24 hours before the read.` : undefined;

  const columns: DataTableColumn<OutcomeRow>[] = [
    { id: "state", header: "State at the read", width: "minmax(108px,1fr)", cell: (row) => <span title={row.tip}>{row.label}</span> },
    { id: "tokens", header: "Tokens", width: "minmax(90px,1.4fr)", cell: (row) => <CountBar count={row.tokens} max={max} tone={row.id === "no_pair" ? "muted" : "hip3"} /> },
    { id: "share", header: "Share", width: "minmax(52px,auto)", numeric: true, cell: outcomeShare },
  ];

  return (
    <Panel
      id="spot-launches-outcomes"
      title="After the sale"
      suffix={period}
      control={<PanelSegment<SpotLaunchWindow> label="Window" options={WINDOWS} value={window} onChange={setWindow} />}
      controlWraps
      capture={{ filename: "spot-launch-outcomes", claim }}
      figures={
        data &&
        data.tokens > 0 && (
          <Figures>
            <Figure label="Tokens sold" value={formatCount(data.tokens)} sub={window === "usdc" ? "paid in USDC, listed" : "paid in HYPE, listed"} />
            <Figure label="Got a pair" size="sm" value={formatCount(got)} sub={`${shareText(got / data.tokens)} of the tokens sold`} />
          </Figures>
        )
      }
      legend={<Legend className="!whitespace-normal" items={[...(block?.readAt != null ? [{ label: `State of each token at ${stampText(block.readAt)}` }] : []), ...(unmatched ? [{ label: unmatched }] : []), ...(note ? [{ label: note }] : [])]} />}
      door={spotDoor("Tokens")}
      skeletonSize={3}
      reserveHeight={180}
      {...state}
    >
      {data &&
        (data.tokens === 0 ? (
          <p className="text-[13px] leading-5 text-text-secondary">No token sold in this window</p>
        ) : (
          // Centred in what the panel beside leaves, so a longer neighbour does not leave one hole under the table.
          <div className="flex flex-1 flex-col justify-center">
            <DataTable caption="What became of the tokens sold" columns={columns} rows={rows} rowId={(row) => row.id} rowHeight={32} />
          </div>
        ))}
    </Panel>
  );
});
