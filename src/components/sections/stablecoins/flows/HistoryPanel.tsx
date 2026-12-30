"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill, ChartPart, TablePart, usePanelView, useViewRows } from "@/components/socle/PanelView";
import { StatusLine } from "@/components/socle/StatusLine";
import { useFlowsHistory, type FlowsHistory } from "@/services/stable";
import { useReadState } from "../../perpetuals/shared/read";
import { Fig, Figs, ReadNotes } from "../shared/bits";
import { FoldTable } from "../shared/FoldTable";
import { clockText, countText, dayMs, dayText, plural, signedUsdText } from "../shared/format";
import { Key } from "../shared/ink";
import { reasonText } from "../shared/labels";
import { panelOf, SERIES_SOURCE } from "../shared/panel";
import { FLOW_DAY_COLUMNS } from "./columns";
import { ENOUGH_DAYS, ENOUGH_HOURS, flowsKept, slotsOf, stepsOf, type FlowStep } from "./history-model";
import { HourFlow, NetKey } from "./HourFlow";

export const HISTORY_TITLE = "Do the flows keep the same direction?";
const STEPS: Record<FlowStep, string> = { day: "By day", hour: "By hour, 7 days" };
export const FLOWS_BY_DAY_LABEL = "USDC in above zero and out under it, day by day, with the net of each day";

/** What the tip calls a day: a part of one says how many of its hours are kept. */
export const dayWords = (d: FlowsHistory) => (at: number) => {
  const one = d.days.find((row) => dayMs(row.day) === at);
  return `${dayText(at)}${one && one.hours < 24 ? `, ${one.hours} of 24 hours` : ""}`;
};

/**
 * The HyperEVM route of USDC beyond the last 24 hours, from our own hourly record: it starts on the day the record started
 * and nothing can be read before. Until two days of hours are kept, a sentence says it. It has its own read.
 */
export function HistoryPanel() {
  const read = useReadState(useFlowsHistory());
  const { block, state } = panelOf(read, read.data, SERIES_SOURCE);
  const [asked, setAsked] = useState<FlowStep>("day");
  const view = usePanelView();
  const pageSize = useViewRows(5, 25);
  const d = block?.data ?? null;
  const reason = block?.reasons[0];
  if (block && !d) {
    const off = reason === "STABLE_FLOWS_HISTORY_OFF";
    return <StatusLine title="The flows by day" action={off ? undefined : { label: "Retry", onClick: state.onRetry }}>{`${reasonText(reason, "Our hourly record is not read")}.`}</StatusLine>;
  }
  const steps = d ? stepsOf(d) : [];
  if (d && steps.length === 0) {
    return (
      <StatusLine title="The flows by day">
        {d.since === null ? "Our hourly record has not kept an hour yet." : `Our record started on ${dayText(dayMs(d.since))}: ${plural(d.keptHours, "hour")} kept.`}
        {` The hours are drawn from ${ENOUGH_HOURS} on, the days from ${ENOUGH_DAYS} on.`}
      </StatusLine>
    );
  }
  const step = steps.includes(asked) ? asked : steps[0];
  const drawn = d && step && block?.readAt ? { ...slotsOf(d, step), kept: flowsKept(d, block.readAt) } : null;
  return (
    <Panel
      id="flows-history"
      title={HISTORY_TITLE}
      suffix={d?.since ? `Since ${dayText(dayMs(d.since))}, UTC` : "By day, UTC"}
      {...state}
      reserveHeight={300}
      control={view !== "tables" && steps.length > 1 ? <PanelSegment label="Step" options={steps.map((value) => ({ value, label: STEPS[value] }))} value={step} onChange={setAsked} /> : undefined}
      figures={
        drawn && (
          <Figs>
            <Fig label="Net since the record started" value={signedUsdText(drawn.kept.netUsd)} />
            {drawn.kept.wholeDays > 0 && <Fig label="Whole days where more left" value={`${countText(drawn.kept.outDays)} of ${countText(drawn.kept.wholeDays)}`} />}
          </Figs>
        )
      }
      legend={
        drawn && (
          <>
            {view !== "tables" && (
              <>
                <Key ink="blue">In, to accounts</Key>
                <Key ink="amber">In, to the linked contract</Key>
                <Key ink="violet">Out</Key>
                <NetKey of={step} />
              </>
            )}
            <Key>{`HyperEVM route only, from our own record. The first and the last day are part of a day${drawn.kept.missingHours > 0 ? `, and ${plural(drawn.kept.missingHours, "hour")} between them ${drawn.kept.missingHours === 1 ? "was" : "were"} not read` : ""}`}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && drawn && (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4">
          <ChartPart>
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              <ChartFill height={260}>
                {(height) =>
                  step === "day" ? (
                    <HourFlow rows={drawn.slots} from={drawn.from} step={drawn.step} height={height} label={FLOWS_BY_DAY_LABEL} stretch={dayWords(d)} />
                  ) : (
                    <HourFlow rows={drawn.slots} from={drawn.from} height={height} stretch={(at) => `${dayText(at)} ${clockText(at)} UTC, 1 hour`} />
                  )
                }
              </ChartFill>
            </div>
          </ChartPart>
          <TablePart>
            <div className="min-w-0">
              <FoldTable caption="USDC in and out, day by day, the latest first" columns={FLOW_DAY_COLUMNS} rows={[...d.days].reverse()} rowId={(row) => row.day} pageSize={pageSize} />
            </div>
          </TablePart>
        </div>
      )}
    </Panel>
  );
}
