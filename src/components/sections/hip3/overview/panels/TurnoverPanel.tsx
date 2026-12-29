"use client";

import { useMemo } from "react";
import { LineChart } from "@/components/socle/charts/LineChart";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Block, Hip3HistoryData } from "@/services/hip3";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { hip3Door } from "../../shared/doors";
import { dateText } from "../../shared/labels";
import { dayMarks, turnoverText } from "../../shared/turnover";
import { wholeTurnover } from "../charts-model";
import { HISTORY_ROUTINE, settle } from "../model";

const pick = (answer: { history: Block<Hip3HistoryData> }) => settle(answer.history, HISTORY_ROUTINE);
const EXPECTED = ["liquidterminal"] as const;
/** Under this many days with a value, the figures say it better than a line. */
const MIN_POINTS = 5;
const HEIGHT = 220;

/**
 * Is open interest traded faster or slower than a month ago? HIP-3 as a whole, one point a UTC day: the volume of the 24
 * hours to 23:00 over the open interest at that hour. The 30 days are the ones the overview carries; the day in progress
 * is left out and a missing day breaks the line.
 */
export function TurnoverPanel({ read }: { read: ReadState<{ history: Block<Hip3HistoryData> }> }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const data = read.data?.history.data ?? null;
  const view = useMemo(() => (data ? wholeTurnover(data) : null), [data]);
  const drawn = view !== null && view.points >= MIN_POINTS;
  const none = <NoData reason="No full day is recorded yet" />;

  return (
    <Panel
      id="hip3-turnover"
      title="Turnover by day"
      suffix="all HIP-3, UTC"
      capture={{ filename: "hip3-turnover", claim: view?.last ? `On ${dateText(view.last.day)}, HIP-3 traded ${turnoverText(view.last.value)} its open interest in 24 hours.` : undefined }}
      figures={
        view ? (
          <Figures>
            <Figure label="Last full day" value={view.last ? turnoverText(view.last.value) : none} sub={view.last ? dateText(view.last.day) : undefined} />
            <Figure label="Median day" size="sm" value={view.median === null ? none : turnoverText(view.median)} sub={`${formatCount(view.points)} ${view.points === 1 ? "day" : "days"}`} />
            <Figure label="Highest day" size="sm" value={view.high ? turnoverText(view.high.value) : none} sub={view.high ? dateText(view.high.day) : undefined} />
          </Figures>
        ) : undefined
      }
      legend={
        view ? (
          <Legend
            items={[
              { label: "Times the open interest: 24h volume to 23:00 UTC over open interest then" },
              ...(view.days.length > 0 ? [{ label: `From ${dateText(view.days[0])}, the day in progress left out` }] : []),
              ...(view.missing > 0 ? [{ label: `${formatCount(view.missing)} ${view.missing === 1 ? "day" : "days"} missing` }] : []),
              ...(drawn ? [] : [{ label: `The line is drawn from ${MIN_POINTS} recorded days` }]),
            ]}
          />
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
            <LineChart
              values={view.values}
              marks={dayMarks(view.days, formatUtcDay)}
              formatValue={turnoverText}
              height={height}
              gutter={48}
              label="Turnover of HIP-3, daily volume over open interest, one point per UTC day"
              describe={(index) => `${dateText(view.days[index])}: ${view.values[index] === null ? "no data" : turnoverText(view.values[index] as number)}`}
              tip={(index) => (
                <>
                  <TipTitle>{dateText(view.days[index])}, last hour UTC</TipTitle>
                  {view.values[index] === null ? (
                    <TipLine>Not recorded</TipLine>
                  ) : (
                    <>
                      <TipLine>
                        <TipFigure label="Turnover" value={turnoverText(view.values[index] as number)} />
                      </TipLine>
                      <TipLine>
                        <TipFigure label="Volume, rolling 24h" value={formatUsdFigure(view.volumeUsd[index])} />
                        <TipFigure label="Open interest" value={formatUsdFigure(view.oiUsd[index])} />
                        {view.markets[index] !== null && <TipFigure label="Markets" value={formatCount(view.markets[index] as number)} />}
                      </TipLine>
                    </>
                  )}
                </>
              )}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
