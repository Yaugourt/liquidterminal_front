"use client";

import { useMemo } from "react";
import { Bars, type Bar } from "@/components/socle/charts/Bars";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { unavailableBlock, type Hip3Auctions, type Hip3RegistrationsByMonth } from "@/services/hip3";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { DexSwatch } from "../../shared/DexSwatch";
import { hip3Door } from "../../shared/doors";
import { dateText, pctText } from "../../shared/labels";
import { MIN_MONTHS, monthName, monthTick } from "../../shared/months";
import { attemptsByMonth } from "../charts-model";
import type { Hip3AuctionsRead } from "../read";

const pick = (answer: Hip3Auctions) => answer.registrationsByMonth ?? unavailableBlock<Hip3RegistrationsByMonth>("NOT_SERVED");
const EXPECTED = ["liquidterminal"] as const;
const HEIGHT = 220;
const OK = { fill: "fill-series-1", swatch: "bg-series-1" };
const REFUSED = { fill: "fill-series-4", swatch: "bg-series-4" };

/**
 * Is demand for new HIP-3 markets growing or fading, and how many attempts fail? Every attempt kept, by UTC month,
 * the registered ones under the failed ones. The window of the page does not apply to it.
 */
export function AttemptsPanel({ read }: { read: Hip3AuctionsRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.registrationsByMonth;
  const data = block?.data ?? null;
  const readAt = block?.readAt ?? null;
  const view = useMemo(() => (data ? attemptsByMonth(data, readAt) : null), [data, readAt]);
  if (!view) return null;

  const drawn = view.months.length >= MIN_MONTHS;
  const bars: Bar[] = view.months.map((month, i) => ({
    key: month,
    value: view.registered[i] + view.failed[i],
    parts: [
      { value: view.registered[i], className: OK.fill },
      { value: view.failed[i], className: REFUSED.fill },
    ],
    partial: i === view.running || (i === 0 && view.firstPartial),
  }));
  const since = view.firstAt === null ? monthName(view.months[0]) : dateText(view.firstAt);
  const last = view.lastFull;
  const parts = [...(view.firstPartial && view.firstAt !== null ? [`the record starts on ${since}`] : []), ...(view.running !== null ? [`${monthName(view.months[view.running])} is under way`] : [])];

  return (
    <Panel
      id="hip3-attempts-by-month"
      title="Attempts by month"
      suffix="registered and failed, UTC"
      capture={{ filename: "hip3-registration-attempts-by-month", claim: `Since ${since}, ${formatCount(view.totalFailed)} of ${formatCount(view.totalRegistered + view.totalFailed)} attempts to register a HIP-3 market have failed.` }}
      figures={
        <Figures>
          <Figure label="Registered" value={formatCount(view.totalRegistered)} sub={`since ${monthName(view.months[0])}`} />
          <Figure size="sm" label="Failed" value={formatCount(view.totalFailed)} sub={view.failedShare === null ? undefined : `${pctText(view.failedShare)} of attempts`} />
          {last !== null && <Figure size="sm" label="Last full month" value={formatCount(view.registered[last] + view.failed[last])} sub={`${monthName(view.months[last])}, ${formatCount(view.failed[last])} failed`} />}
        </Figures>
      }
      legend={
        <>
          {drawn &&
            [
              { label: "Registered", swatch: OK.swatch },
              { label: "Failed", swatch: REFUSED.swatch },
            ].map((item) => (
              <span key={item.label} className="flex items-center gap-1.5 whitespace-nowrap">
                <DexSwatch className={item.swatch} />
                {item.label}
              </span>
            ))}
          <Legend
            items={[
              { label: "Every attempt on record, whatever window the other panels show" },
              ...(parts.length > 0 ? [{ label: `Hatched, read in part: ${parts.join(", ")}` }] : []),
              ...(drawn ? [] : [{ label: `The bars are drawn from ${MIN_MONTHS} months` }]),
            ]}
          />
        </>
      }
      door={hip3Door("DEXs")}
      skeleton="block"
      reserveHeight={drawn ? HEIGHT : 48}
      {...state}
    >
      {drawn && (
        <div className="flex min-h-0 flex-1 flex-col">
          <ChartFill height={HEIGHT}>
            {(height) => (
              <Bars
                bars={bars}
                height={height}
                from="end"
                whole
                axisText={formatCount}
                valueText={formatCount}
                slotText={(i) => monthTick(view.months[i])}
                label="Attempts to register a HIP-3 market by month, registered and failed"
                tip={(i) => (
                  <>
                    <TipTitle>{`${monthName(view.months[i])}${i === view.running ? ", under way" : ""}`}</TipTitle>
                    <TipLine>
                      <TipFigure label="Registered" value={formatCount(view.registered[i])} />
                      <TipFigure label="Failed" value={formatCount(view.failed[i])} />
                    </TipLine>
                  </>
                )}
              />
            )}
          </ChartFill>
        </div>
      )}
    </Panel>
  );
}
