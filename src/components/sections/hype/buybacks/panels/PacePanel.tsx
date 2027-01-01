"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { BuybackPace, HypeBlock } from "@/services/hype";
import { formatCompactAxis } from "../../shared/axis";
import { BarChart } from "../../shared/BarChart";
import { Fig, Figs, ReadNotes, Val } from "../../shared/bits";
import { countText, dayText, hypeText, plural, stampText, usdText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { paceFigures, paceHours } from "../model";

type WindowKey = BuybackPace["windows"][number]["key"];
type Measure = "usd" | "hype" | "fills";
const TEXT: Record<Measure, (n: number) => string> = { usd: usdText, hype: hypeText, fills: countText };
const UNIT: Record<Measure, string> = { usd: "in dollars", hype: "in HYPE", fills: "in executions" };

export function PacePanel({ block, state }: { block: HypeBlock<BuybackPace> | null; state: HypePanelProps }) {
  const [key, setKey] = useState<WindowKey>("24h");
  const [measure, setMeasure] = useState<Measure>("usd");
  const data = block?.data;
  const w = data?.windows.find((window) => window.key === key) ?? null;
  const month = data?.windows.find((window) => window.key === "30d");
  const hours = data && w ? paceHours(data, w.from) : [];
  const pace = paceFigures(hours, measure);
  const text = (value: number | undefined) => (value === undefined ? "" : TEXT[measure](measure === "fills" ? Math.round(value) : value));
  const notRead = hours.filter((slot) => slot.hour === null).length;
  // No closed hour and no running one: 0 of 0 hours says nothing, and the chart has no bar to draw.
  const none = data != null && !hours.some((slot) => slot.hour !== null);
  const mark = (at: number) => (key === "24h" ? new Date(at).toISOString().slice(11, 16) : dayText(at));
  return (
    <Panel
      id="buybacks-pace"
      title="How fast does the fund buy?"
      suffix="per UTC hour"
      {...state}
      status={none ? "empty" : state.status}
      emptyLabel="No hour of this window is read yet"
      controlWraps
      control={
        <div className="flex flex-wrap gap-2">
          <PanelSegment label="Window" options={[{ value: "24h", label: "24h" }, { value: "7d", label: "7d" }, { value: "30d", label: "30d" }]} value={key} onChange={setKey} />
          <PanelSegment label="Measure" options={[{ value: "usd", label: "Dollars" }, { value: "hype", label: "HYPE" }, { value: "fills", label: "Executions" }]} value={measure} onChange={setMeasure} />
        </div>
      }
      capture={{ filename: "hype-buying-pace" }}
      figures={
        w ? (
          <Figs>
            <Fig lead label="Average an hour" value={<Val text={text(pace?.mean)} reason="No closed hour was read" />} sub={`${UNIT[measure].slice(3)}, ${plural(w.closedHours, "closed hour")}`} />
            <Fig label="Busiest hour" value={<Val text={text(pace?.busiest.value)} reason="No closed hour was read" />} sub={pace && stampText(pace.busiest.at)} />
            <Fig label="Hours with no purchase" value={<Val text={w.closedHours > 0 ? countText(w.hoursWithoutBuy) : ""} reason="No closed hour was read" />} sub={`of ${countText(w.closedHours)}`} />
          </Figs>
        ) : null
      }
      legend={
        <>
          <Key ink="violet">{`Bought per hour, ${UNIT[measure]}`}</Key>
          {hours.some((slot) => slot.hour?.inProgress) && <Key ink="violet" fill="running">Hour in progress</Key>}
          {notRead > 0 && <Key ink="dim" fill="gap">{`${plural(notRead, "hour")} not read`}</Key>}
          {notRead === 0 && month && month.hoursNotRead > 0 && <Key>{`Over 30 days, ${plural(month.hoursNotRead, "hour")} not read`}</Key>}
          <ReadNotes block={block} />
        </>
      }
      skeleton="block"
      reserveHeight={220}
    >
      {data && (
        <RowFill height={220}>
          {(height) => (
            <BarChart
              slots={hours.map(({ at, hour }) => ({ key: String(at), mark: mark(at), gap: hour === null, running: hour?.inProgress, stacks: [[{ value: hour?.[measure] ?? 0, ink: "violet" }]] }))}
              label={`Bought by the Assistance Fund per hour, ${UNIT[measure]}`}
              axisText={measure === "usd" ? formatUsdAxis : formatCompactAxis}
              totalText={TEXT[measure]}
              height={height}
              tip={(i) => {
                const { at, hour } = hours[i];
                return (
                  <>
                    <TipTitle>{stampText(at)}{hour?.inProgress ? ", in progress" : ""}</TipTitle>
                    {hour === null ? <TipLine>Not read</TipLine> : (
                      <>
                        <TipLine><TipFigure label="Bought" value={usdText(hour.usd)} /></TipLine>
                        <TipLine><TipFigure label="HYPE" value={hypeText(hour.hype)} /></TipLine>
                        <TipLine><TipFigure label="Executions" value={countText(hour.fills)} /></TipLine>
                      </>
                    )}
                  </>
                );
              }}
            />
          )}
        </RowFill>
      )}
    </Panel>
  );
}
