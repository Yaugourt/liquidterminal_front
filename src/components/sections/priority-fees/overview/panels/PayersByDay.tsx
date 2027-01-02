"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Panel } from "@/components/socle/Panel";
import type { PanelStatus } from "@/components/socle/panel-state";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { PayersByDay, PayersDaily } from "@/services/priority-fees/payers-daily";
import { Key } from "../../../hype/shared/ink";
import { LinesChart } from "../../../hype/shared/LinesChart";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../../perpetuals/shared/checkup/StatusLine";
import type { ReadState } from "../../../perpetuals/shared/read";
import { EvenFill } from "../../shared/Twin";
import { countText, hypeText, shareText } from "../model";
import { freshText, isKept, noShareReason, payersDailyLine, PAYERS_WINDOW, withoutShare } from "../payers-daily";
import { stackOf } from "./UseCharts";

const TITLE = "Who pays, day by day";

/** The days alone between two gaps: a line draws nothing there, a dot does. */
const lone = (values: readonly (number | null)[]) => values.flatMap((value, index) => (value !== null && (values[index - 1] ?? null) === null && (values[index + 1] ?? null) === null ? [index] : []));

/** The two charts, one over the other on the same days: the share of the largest payers, and how many of the ranked ones were new. `height` is that of the two together. */
export function PayersByDayCharts({ data, height }: { data: PayersByDay; height: number }) {
  const { days } = data;
  const words = (index: number) => {
    const { day, first, topTen, fresh } = days[index];
    const why = noShareReason(days[index]);
    return why !== null ? `${formatUtcDay(day)}: ${why}${fresh === null ? "" : `, ${fresh} new`}` : `${formatUtcDay(day)}: ten largest ${shareText(topTen)}, largest ${shareText(first)}${fresh === null ? "" : `, ${fresh} new`}`;
  };
  const tip = (index: number) => {
    const why = noShareReason(days[index]);
    const { day, first, topTen, fresh, hype, payers, ranked, comparedDays } = days[index];
    return (
      <>
        <TipTitle>{formatUtcDay(day)}</TipTitle>
        {why !== null && <TipLine>{why}</TipLine>}
        {isKept(days[index]) && (
          <>
            {(topTen !== null || first !== null) && (
              <TipLine>
                {topTen !== null && <TipFigure label="Ten largest" value={shareText(topTen)} />}
                <TipFigure label="Largest" value={shareText(first)} />
              </TipLine>
            )}
            {hype !== null && <TipLine>{`Of ${hypeText(hype)} HYPE${payers === null ? "" : ` paid by ${countText(payers)} addresses`}`}</TipLine>}
            <TipLine>{fresh === null ? `New: too few days kept before (${comparedDays})` : <TipFigure label="New" value={`${fresh} of ${countText(ranked)}`} />}</TipLine>
          </>
        )}
      </>
    );
  };
  const span = `${formatUtcDay(days[0].day)} to ${formatUtcDay(days[days.length - 1].day)}`;
  const names = days.map((day) => day.day);
  const [first, topTen, fresh] = [days.map((day) => day.first), days.map((day) => day.topTen), days.map((day) => day.fresh)];
  const { shown, each } = data.summary.freshDays > 0 ? stackOf(height) : { shown: 1, each: height - 24 };
  return (
    <div data-chart="pf-payers-daily" className="grid gap-4">
      <div className="min-w-0">
        <h3 className="mb-1 text-[13px] font-medium leading-5">Share of the HYPE paid</h3>
        <LinesChart
          days={names}
          series={[
            { id: "topTen", ink: "blue", values: topTen, dots: lone(topTen), end: { text: "Ten largest" } },
            { id: "first", ink: "amber", values: first, dots: lone(first), end: { text: "Largest" } },
          ]}
          scale="zero"
          axisText={(value) => `${Number((value * 100).toFixed(1))}%`}
          tip={tip}
          describe={words}
          label={`Share of the order priority paid by the ten largest payers and by the largest, per UTC day, ${span}`}
          height={each}
        />
      </div>
      {shown === 2 && (
        <div className="min-w-0">
          <h3 className="mb-1 text-[13px] font-medium leading-5">{`New addresses among the ${data.limit} largest`}</h3>
          <LinesChart days={names} series={[{ id: "fresh", ink: "white", values: fresh, dots: lone(fresh) }]} scale="zero" axisText={(value) => (Number.isInteger(value) ? String(value) : "")} tip={tip} describe={words} label={`Addresses ranked that day and in none of the rankings kept of the ${PAYERS_WINDOW} days before, ${span}`} height={each} />
        </div>
      )}
    </div>
  );
}

/** Who pays for priority: a few addresses, always the same ones? */
export function PayersByDayPanel({ read, height }: { read: ReadState<PayersDaily>; height: number }) {
  const phone = useIsPhone();
  const block = read.data?.block;
  const line = payersDailyLine(read.data);
  if (line) return <StatusLine title={TITLE}>{line}</StatusLine>;
  const data = block?.data ?? null;
  const status: PanelStatus = !block ? (read.hasError && !read.isLoading ? "error" : "loading") : block.status === "unavailable" ? "error" : block.status === "stale" || read.isStale ? "stale" : block.status === "partial" ? "partial" : "ready";
  const summary = data?.summary;
  return (
    <Panel
      id="pf-payers-daily"
      title={TITLE}
      suffix={data && !phone ? "per full UTC day" : undefined}
      source={["hypedexer", "liquidterminal"]}
      status={status}
      readAt={block?.readAt ?? null}
      onRetry={read.refetch}
      skeleton="block"
      reserveHeight={height}
      capture={{ filename: "priority-payers-by-day", claim: summary && summary.topTen !== null ? `On a median day, ten addresses pay ${shareText(summary.topTen)} of the order priority burned on Hyperliquid.` : undefined }}
      figures={
        summary && (
          <Figures>
            <Figure label="Ten largest, median day" value={shareText(summary.topTen)} sub="of the HYPE paid" />
            <Figure label="Largest, median day" size="sm" value={shareText(summary.first)} sub="of the HYPE paid" />
            {summary.fresh !== null && data && <Figure label="New, median day" size="sm" value={freshText(summary.fresh)} sub={`of the ${data.limit} largest`} />}
          </Figures>
        )
      }
      legend={
        data && (
          <>
            <Key ink="blue">The ten largest payers of the day</Key>
            <Key ink="amber">The largest one</Key>
            <Key>{`New: in none of the rankings kept of the ${PAYERS_WINDOW} days before. Only the ${data.limit} largest of a day are ranked`}</Key>
            <Key>Addresses are not people: one trader can use several</Key>
            {data.daysMissing > 0 && <Key>{`${data.daysMissing} ${data.daysMissing === 1 ? "day" : "days"} not kept: the lines are broken there`}</Key>}
            {withoutShare(data) > 0 && <Key>{`${withoutShare(data)} ${withoutShare(data) === 1 ? "day" : "days"} kept without a share: the total of the day is missing or too low`}</Key>}
            <Key>Each day is read within the hour after its end, over the 24 hours before</Key>
          </>
        )
      }
    >
      {data && <EvenFill height={height}>{(tall) => <PayersByDayCharts data={data} height={tall} />}</EvenFill>}
    </Panel>
  );
}
