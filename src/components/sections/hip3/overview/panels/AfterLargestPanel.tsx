"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Block, Hip3HistoryData } from "@/services/hip3";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { DexStackedBars } from "../../shared/DexStackedBars";
import { DexSwatch } from "../../shared/DexSwatch";
import { hip3Door } from "../../shared/doors";
import { dateText, pctText } from "../../shared/labels";
import { afterLargest } from "../charts-model";
import { HISTORY_ROUTINE, paletteFor, settle } from "../model";

const pick = (answer: { history: Block<Hip3HistoryData> }) => settle(answer.history, HISTORY_ROUTINE);
const EXPECTED = ["liquidterminal"] as const;
/** Under this many days with a value, the figures say it better than bars. */
const MIN_POINTS = 5;
const HEIGHT = 220;

/**
 * How do the other DEXs compare once the largest is taken out? Their volume of each UTC day, stacked, on a scale of their
 * own: the stacked history draws them as a thread under the first. The page draws this panel only when one DEX holds half
 * of the volume or more, names it and says its share. The day in progress is a lighter bar, outside the figures.
 */
export function AfterLargestPanel({ read, order }: { read: ReadState<{ history: Block<Hip3HistoryData> }>; order: readonly string[] }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const data = read.data?.history.data ?? null;
  const view = useMemo(() => (data ? afterLargest(data, paletteFor(order, data)) : null), [data, order]);
  const drawn = view !== null && view.points >= MIN_POINTS;
  // The days that were summed: a missing one is not among them.
  const days = view ? `${formatCount(view.points)} full ${view.points === 1 ? "day" : "days"}` : "";
  const name = (key: string) => view?.legend.find((item) => item.key === key)?.label ?? key;

  return (
    <Panel
      id="hip3-after-largest"
      title="DEXs after the largest"
      suffix="volume by day, UTC"
      capture={{ filename: "hip3-dexs-after-the-largest", claim: view ? `Outside ${view.leader.dex}, the HIP-3 DEXs traded ${formatUsdFigure(view.totalUsd)} in ${days}, ${pctText(1 - view.leader.share)} of HIP-3 volume.` : undefined }}
      figures={
        view ? (
          <Figures>
            <Figure label={`Without ${view.leader.dex}`} value={formatUsdFigure(view.totalUsd)} sub={`${days}, ${pctText(1 - view.leader.share)} of HIP-3`} />
            <Figure label="Largest of them" size="sm" value={view.top.dex} sub={`${pctText(view.top.share)} of them`} />
            <Figure label="Last full day" size="sm" value={view.last ? formatUsdFigure(view.last.value) : <NoData reason="No full day is recorded yet" />} sub={view.last ? dateText(view.last.day) : undefined} />
          </Figures>
        ) : undefined
      }
      legend={
        view ? (
          <>
            {view.legend.map((item) => (
              <span key={item.key} className="flex items-center gap-1.5 whitespace-nowrap">
                <DexSwatch className={item.swatch} />
                {item.label}
              </span>
            ))}
            <Legend
              items={[
                { label: `${view.leader.dex} left out: ${pctText(view.leader.share)} of the volume of these ${days}` },
                ...(view.running !== null ? [{ label: "The lighter bar is the day in progress" }] : []),
                ...(view.missingDays > 0 ? [{ label: `${formatCount(view.missingDays)} ${view.missingDays === 1 ? "day" : "days"} missing` }] : []),
                ...(drawn ? [] : [{ label: `The bars are drawn from ${MIN_POINTS} recorded days` }]),
              ]}
            />
          </>
        ) : undefined
      }
      door={hip3Door("DEXs")}
      skeleton="block"
      emptyLabel="Nothing recorded yet"
      reserveHeight={drawn || !data ? HEIGHT : 48}
      {...state}
    >
      {view && drawn && (
        <ChartFill height={HEIGHT}>
          {(height) => (
            <DexStackedBars
              days={view.days}
              stacks={view.stacks}
              runningIndex={view.running}
              height={height}
              label={`Daily volume of the HIP-3 DEXs without ${view.leader.dex}, by DEX`}
              tip={(index) => {
                const entries = view.stacks.map((stack) => ({ stack, value: stack.values[index] })).filter((entry) => entry.value !== null && entry.value > 0);
                return (
                  <>
                    <TipTitle>{dateText(view.days[index])}, UTC day</TipTitle>
                    {entries.length === 0 ? (
                      <TipLine>{view.stacks.every((stack) => stack.values[index] === null) ? "Not recorded" : "No volume"}</TipLine>
                    ) : (
                      <TipLine>
                        {[...entries].reverse().map((entry) => (
                          <TipFigure key={entry.stack.key} label={name(entry.stack.key)} value={formatUsdFigure(entry.value)} />
                        ))}
                      </TipLine>
                    )}
                    {view.running === index && <TipLine>Day in progress</TipLine>}
                  </>
                );
              }}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
