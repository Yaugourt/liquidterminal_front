"use client";

import { useState, type ReactNode } from "react";
import type { DoorTarget } from "@/components/socle/DoorLink";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { HistoryWindow, ValueHistory } from "@/services/vaults";
import { ReadNotes, Return, Signed, Fig, Figs } from "../bits";
import { countText, dayYearText, HISTORY_OPTIONS, signedUsdText, pointText, usdText, WINDOW_LABEL } from "../format";
import { FoldTable } from "../FoldTable";
import { historyRows, WINDOW_COLUMNS } from "../history-rows";
import { leavesZeroOut, NOT_FROM_ZERO } from "../chart-frame";
import { Key } from "../ink";
import { reasonText } from "../labels";
import type { PanelOf } from "../panel";
import { TimeChart } from "../TimeChart";
import { Twin, useTwinPart } from "../Twin";

type Measure = "value" | "gain";
const MEASURES = [
  { value: "value", label: "Value" },
  { value: "gain", label: "Gain" },
] as const;

interface HistoryPanelProps extends PanelOf<ValueHistory> {
  id: string;
  title: string;
  suffix?: string;
  start: HistoryWindow;
  /**
   * `full`: value change, net flow, gain and return. `noFlow`: the net flow has its own panel on this page. `level`: only
   * the level at both ends; the table beside it gives the rest.
   */
  figures: "full" | "noFlow" | "level";
  /** The switch between the value and the gain. */
  withGain?: boolean;
  netFlowSub?: string;
  door?: DoorTarget;
  note?: ReactNode;
  /** What stands over the four windows in Tables, and its note, when the page has more to say than `figures`. */
  inTables?: { figures: ReactNode; note: ReactNode };
  height?: number;
}

/** The value of a vault in time, for a named window; in Tables, its four windows side by side. A rise of the value is never written as a performance. */
export function HistoryPanel({ block, state, id, title, suffix, start, figures, withGain = false, netFlowSub, door, note, inTables, height = 260 }: HistoryPanelProps) {
  const [chosen, setChosen] = useState<HistoryWindow>(start);
  const [measure, setMeasure] = useState<Measure>("value");
  const data = block?.data ?? null;
  const has = (window: HistoryWindow) => data === null || data.windows[window] !== null;
  // A vault with no point in the chosen window opens on one that has some.
  const window = has(chosen) ? chosen : (HISTORY_OPTIONS.find((option) => has(option.value))?.value ?? chosen);
  const now = data?.windows[window] ?? null;
  const series = data?.series[window] ?? [];
  const label = WINDOW_LABEL[window];
  const all = window === "allTime";
  const gain = measure === "gain";
  const part = useTwinPart("chart");
  const drawn = series.map((point) => (gain ? point[2] : point[1]));
  const zero = gain || all;

  return (
    <Panel
      id={id}
      title={title}
      suffix={suffix}
      {...state}
      status={data && !now ? "empty" : state.status}
      emptyLabel="No point in any window"
      skeleton="block"
      reserveHeight={height + 70}
      controlWraps={withGain}
      control={part === "table" ? undefined : (
        <span className="flex flex-wrap items-center gap-2">
          {withGain && <PanelSegment label="Measure" options={MEASURES} value={measure} onChange={setMeasure} />}
          <PanelSegment label="Window" options={HISTORY_OPTIONS.filter((option) => has(option.value))} value={window} onChange={setChosen} />
        </span>
      )}
      figures={
        data && now && part === "table" ? (
          // On a page where the level is said nowhere else beside the table.
          figures !== "full" ? inTables?.figures : (
            <Figs>
              <Fig lead label="Value now" value={usdText(data.valueUsd)} sub="deposits included" />
              {data.windows.allTime && <Fig label="Gain since creation" value={signedUsdText(data.windows.allTime.gainUsd)} sub="deposits left out" />}
            </Figs>
          )
        ) : now && (
          <Figs>
            {figures === "level" ? (
              <>
                <Fig lead label={gain ? `Gain, ${all ? "since creation" : label}` : `Change of value, ${all ? "since creation" : label}`} value={signedUsdText(gain ? now.gainUsd : now.changeUsd)} sub={gain ? "deposits left out" : "net flow plus gain"} />
                {!gain && <Fig label="Start of the window" value={usdText(now.startUsd)} sub={pointText(now.from, block?.readAt ?? null)} />}
              </>
            ) : (
              <>
                {all ? <Fig lead label="Gain since creation" value={signedUsdText(now.gainUsd)} sub="deposits left out" /> : <Fig lead label={`Value change, ${label}`} value={signedUsdText(now.changeUsd)} sub={`from ${usdText(now.startUsd)} at the start`} />}
                {figures === "full" && <Fig label={all ? "Net flow" : `Net flow, ${label}`} value={<Signed value={now.netFlowUsd} reason={reasonText(now.netFlowReason)} />} sub={now.netFlowUsd === null ? undefined : netFlowSub} />}
                {!all && <Fig label={`Gain, ${label}`} value={signedUsdText(now.gainUsd)} sub="deposits left out" />}
                <Fig label={all ? "Return" : `Return, ${label}`} value={<Return value={now.return} reason={now.returnReason} />} sub={now.return === null ? undefined : "time weighted"} />
              </>
            )}
          </Figs>
        )
      }
      legend={
        now && (
          <>
            {note}
            {part === "chart" && <Key>{`${countText(now.points)} points from ${dayYearText(now.from)}, not evenly spaced`}</Key>}
            {!gain && <Key>The value includes deposits and withdrawals</Key>}
            {part === "chart" && leavesZeroOut(drawn, zero) && <Key>{NOT_FROM_ZERO}</Key>}
            {part === "table" && <Key>Return time weighted, not annualised</Key>}
            {part === "table" && inTables?.note}
            <ReadNotes block={block} />
          </>
        )
      }
      door={door}
    >
      {now && data && (
        <Twin
          part={part}
          table={<FoldTable caption={`${title} by window`} columns={WINDOW_COLUMNS} rows={historyRows(data)} rowId={(row) => row.window} rowHeight={38} />}
          chart={
            <ChartFill height={height}>
              {(room) => (
        <TimeChart
          points={series.map((point, index) => [point[0], drawn[index]] as const)}
          label={`${gain ? "Gain" : "Value"}, ${all ? "since creation" : label}`}
          height={room}
          zero={zero}
          tip={(index) => {
            const [at, value, gained] = series[index];
            return (
              <>
                <TipTitle>{pointText(at, block?.readAt ?? null)}</TipTitle>
                <TipLine>
                  <TipFigure label="Value" value={usdText(value)} />
                  <TipFigure label="Change since the start" value={signedUsdText(value - series[0][1])} />
                  <TipFigure label="Gain since the start" value={signedUsdText(gained)} />
                </TipLine>
              </>
            );
          }}
        />
              )}
            </ChartFill>
          }
        />
      )}
    </Panel>
  );
}
