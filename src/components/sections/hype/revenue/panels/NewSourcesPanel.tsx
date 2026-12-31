"use client";

import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { HypeBlock, RevenueDaily } from "@/services/hype";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { dayYearText, plural, usdText } from "../../shared/format";
import { Key, type InkId } from "../../shared/ink";
import { LinesChart } from "../../shared/LinesChart";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { sourceStarts, type NewSource } from "../trends";

const HEIGHT = 280;
export const SOURCE: Record<NewSource, { label: string; ink: InkId }> = {
  hip3: { label: "HIP-3 auctions", ink: "violet" },
  priority: { label: "Priority fees burned", ink: "amber" },
  hip4: { label: "HIP-4 fees", ink: "blue" },
};

/** Which of the newer sources grew fastest? Their running totals, each from its own first day. */
export function NewSourcesPanel({ block, state }: { block: HypeBlock<RevenueDaily> | null; state: HypePanelProps }) {
  const data = block?.data;
  const starts = data ? sourceStarts(data) : [];
  const longest = starts.length > 0 ? Math.max(...starts.map((source) => source.running.length)) : 0;
  const days = Array.from({ length: longest }, (_, i) => String(i));
  const none = data != null && (starts.length === 0 || longest < 5);
  return (
    <Panel
      id="revenue-new-sources"
      title="Which new source of income grew fastest?"
      {...state}
      status={none ? "empty" : state.status}
      emptyLabel="No newer source has five days yet"
      capture={{ filename: "hype-new-sources-of-income" }}
      figures={
        starts.length > 0 ? (
          <Figs>
            {[...starts].sort((a, b) => b.totalUsd - a.totalUsd).map((source, i) => (
              <Fig key={source.id} lead={i === 0} label={SOURCE[source.id].label} value={usdText(source.totalUsd)} sub={`in ${plural(source.running.length, "day")}`} />
            ))}
          </Figs>
        ) : null
      }
      legend={
        <>
          {starts.map((source) => <Key key={source.id} ink={SOURCE[source.id].ink}>{`${SOURCE[source.id].label}, from ${dayYearText(source.firstDay)}`}</Key>)}
          <Key>Running totals, each from its first day. Amounts paid in HYPE at the close of their day</Key>
          <ReadNotes block={block} />
        </>
      }
      skeleton="block"
      reserveHeight={HEIGHT}
    >
      {!none && starts.length > 0 && (
        <RowFill height={HEIGHT}>
          {(height) => (
            <LinesChart
              days={days}
              slotText={(i) => (i === 0 ? "start" : `day ${i + 1}`)}
              height={height}
              scale="zero"
              series={starts.map((source) => ({ id: source.id, ink: SOURCE[source.id].ink, values: days.map((_, i) => source.running[i] ?? null) }))}
              label="What each newer source of income brought in since its first day, added up day after day"
              axisText={formatUsdAxis}
              describe={(i) => `Day ${i + 1}: ${starts.filter((source) => source.running[i] != null).map((source) => `${SOURCE[source.id].label} ${usdText(source.running[i])}`).join(", ")}`}
              tip={(i) => (
                <>
                  <TipTitle>{`Day ${i + 1}`}</TipTitle>
                  {starts.map((source) => <TipLine key={source.id}><TipFigure label={SOURCE[source.id].label} value={i >= source.running.length ? "not that old" : usdText(source.running[i]) || "not read"} /></TipLine>)}
                </>
              )}
            />
          )}
        </RowFill>
      )}
    </Panel>
  );
}
