"use client";

import { useMemo } from "react";
import { Bars, type Bar } from "@/components/socle/charts/Bars";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { unavailableBlock, type Hip3Dexs, type Hip3RegistrationsByMonth } from "@/services/hip3";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { DexSwatch } from "../../shared/DexSwatch";
import { hip3Door } from "../../shared/doors";
import { dateText } from "../../shared/labels";
import { MIN_MONTHS, monthName, monthTick } from "../../shared/months";
import type { DexPalette } from "../../shared/palette";
import { marketsAdded } from "../charts-model";
import { joinNames } from "../labels";
import type { Hip3DexsRead } from "../read";

const pick = (answer: Hip3Dexs) => answer.registrationsByMonth ?? unavailableBlock<Hip3RegistrationsByMonth>("NOT_SERVED");
const EXPECTED = ["liquidterminal"] as const;
const HEIGHT = 220;
const UNNAMED = "no DEX named";

/**
 * Which DEXs are still adding markets? The registrations that succeeded in each UTC month, stacked by DEX with the
 * colours of the page. The month under way and the one the record starts in are hatched: they are read in part.
 */
export function MarketsAddedPanel({ read, order, palette }: { read: Hip3DexsRead; order: readonly string[]; palette: DexPalette }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.registrationsByMonth;
  const data = block?.data ?? null;
  const readAt = block?.readAt ?? null;
  const view = useMemo(() => (data ? marketsAdded(data, order, readAt) : null), [data, order, readAt]);
  if (!view) return null;

  const drawn = view.months.length >= MIN_MONTHS;
  const fill = (dex: string) => palette.of(dex).fill;
  const bars: Bar[] = view.months.map((month, i) => ({
    key: month,
    value: view.totals[i],
    parts: [...view.own.map((series) => ({ value: series.values[i], className: fill(series.dex) })), { value: view.rest[i], className: palette.of("").fill }],
    partial: i === view.running || (i === 0 && view.firstPartial),
  }));
  const last = view.lastFull;
  const lead = last === null ? undefined : view.byMonth[last][0];
  const parts = [
    ...(view.firstPartial && data?.firstAt != null ? [`the record starts on ${dateText(data.firstAt)}`] : []),
    ...(view.running !== null ? [`${monthName(view.months[view.running])} is under way`] : []),
  ];

  return (
    <Panel
      id="hip3-markets-added"
      title="Markets added"
      suffix="by month and DEX, UTC"
      capture={{
        filename: "hip3-markets-added-by-month",
        claim: `${formatCount(view.total)} markets have been registered on HIP-3 DEXs since ${monthName(view.months[0])}${last === null ? "" : `, ${formatCount(view.totals[last])} of them in ${monthName(view.months[last])}`}.`,
      }}
      figures={
        <Figures>
          <Figure label="Registered" value={formatCount(view.total)} sub={`since ${monthName(view.months[0])}`} />
          {last !== null && <Figure size="sm" label="Last full month" value={formatCount(view.totals[last])} sub={lead ? `${monthName(view.months[last])}, most on ${lead.dex ?? UNNAMED}` : monthName(view.months[last])} />}
          {view.running !== null && <Figure size="sm" label="Month under way" value={formatCount(view.totals[view.running])} sub={`${monthName(view.months[view.running])} so far`} />}
        </Figures>
      }
      legend={
        <>
          {drawn &&
            view.own.map((series) => (
              <span key={series.dex} className="flex items-center gap-1.5 whitespace-nowrap">
                <DexSwatch className={palette.of(series.dex).swatch} />
                {series.dex}
              </span>
            ))}
          {drawn && view.restDexes.length > 0 && (
            <span className="flex max-w-full items-center gap-1.5">
              <DexSwatch className={palette.of("").swatch} />
              {`Others: ${joinNames(view.restDexes.map((dex) => dex ?? UNNAMED))}`}
            </span>
          )}
          <Legend
            items={[
              { label: "Markets registered each month; halted and delisted ones still count" },
              ...(parts.length > 0 ? [{ label: `Hatched, read in part: ${parts.join(", ")}` }] : []),
              ...(drawn ? [] : [{ label: `The bars are drawn from ${MIN_MONTHS} months` }]),
            ]}
          />
        </>
      }
      door={hip3Door("Auctions")}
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
                label="Markets registered on HIP-3 DEXs by month, stacked by DEX"
                tip={(i) => (
                  <>
                    <TipTitle>{`${monthName(view.months[i])}${i === view.running ? ", under way" : ""}`}</TipTitle>
                    {view.byMonth[i].length === 0 ? (
                      <TipLine>No market registered</TipLine>
                    ) : (
                      <>
                        <TipLine>
                          {view.byMonth[i].map((entry) => (
                            <TipFigure key={entry.dex ?? ""} label={entry.dex ?? UNNAMED} value={formatCount(entry.count)} />
                          ))}
                        </TipLine>
                        <TipLine>
                          <TipFigure label="All DEXs" value={formatCount(view.totals[i])} />
                        </TipLine>
                      </>
                    )}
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
