"use client";

import { useMemo, type ReactNode } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Panel } from "@/components/socle/Panel";
import { usePanelView } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { compactCount, formatUsdAxis } from "@/lib/formatters/numberFormatting";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { BUILDER_CODES_REASON, type BuilderCodesBuilder, type BuilderCodesHistory } from "@/services/builder-codes";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import type { ReadState } from "../../perpetuals/shared/read";
import { useBlockPanel } from "../../perpetuals/shared/useBlockPanel";
import { changeText, dateText, pctText } from "../../hip3/shared/labels";
import { fullCountText, reasonText, usdText } from "../shared/labels";
import { BuilderDayBars } from "../trends/charts/BuilderDayBars";
import { missingText } from "../trends/model";
import { FILES_SOURCES } from "../trends/read";
import { DaysTable } from "./DayPanels";
import { historyView } from "./history";

export const HISTORY_TITLE = "Is this app growing, or was it one good week?";
const pick = (answer: BuilderCodesBuilder) => answer.history;
const isEmpty = (data: BuilderCodesHistory) => data.daysRead === 0;
const countAxis = (value: number) => compactCount(value, { fallback: "" });
/** The opacity of the days outside the best week. */
const QUIET = 0.45;

export const spanText = (from: string, to: string) => (from === to ? formatUtcDay(from) : `${formatUtcDay(from)} to ${formatUtcDay(to)}`);

/** The one line a phone shows on the folded panel. */
export const historySummary = (data: BuilderCodesHistory | null | undefined) => (data && data.feesMedian.recent !== null && data.feesMedian.change !== null ? `Median day ${usdText(data.feesMedian.recent)}, ${changeText(data.feesMedian.change)}` : "Its last five weeks, day by day");

/** The two halves of the question in one sentence, with only what is known. */
export function historyClaim({ feesMedian, best, daysRead, totalFees }: BuilderCodesHistory): string {
  const { recent, before } = feesMedian;
  const moved = recent !== null && before !== null ? `The median day of this builder went from ${usdText(before)} to ${usdText(recent)} in fees` : `This builder earned ${usdText(totalFees)} in fees over the ${daysRead} days read`;
  return best ? `${moved}; its best 7 days in a row made ${pctText(best.share)} of the fees of ${daysRead} days.` : `${moved}.`;
}

function KeyMark({ opacity, hatched = false, children }: { opacity?: number; hatched?: boolean; children: ReactNode }) {
  return (
    <span className="flex max-w-full items-center gap-1.5">
      <i
        aria-hidden
        style={hatched ? { backgroundImage: "repeating-linear-gradient(45deg, currentColor 0 1px, transparent 1px 4px)" } : { opacity }}
        className={`inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] ${hatched ? "text-text-secondary" : "bg-series-1"}`}
      />
      {children}
    </span>
  );
}

/** One of the two charts, under its name. */
function Chart({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <h3 className="mb-1 text-[13px] font-medium leading-5 text-text-secondary">{name}</h3>
      {children}
    </div>
  );
}

/**
 * The last five weeks of one builder, day by day, from the daily files: its fees with its best seven days in a row standing
 * out, and its users (their bars are in the panel of new users when that one is served). A week that carries the whole window is seen at once, and so is a level that holds after it. The same
 * comparison for every builder followed says whether the app moved or the whole market did. The files of the last days are
 * not published yet: their slots are hatched, never zero. An address whose files are not read is one line that says so.
 * In Tables, the same days as rows.
 */
export function HistoryPanel({ read }: { read: ReadState<BuilderCodesBuilder> }) {
  const tables = usePanelView() === "tables";
  const state = useBlockPanel(read, pick, { expected: FILES_SOURCES, isEmpty });
  const block = read.data?.history;
  const data = block?.data ?? null;
  const view = useMemo(() => (data ? historyView(data) : null), [data]);

  if (block && block.status === "unavailable") {
    const [reason] = block.reasons;
    const settled = reason === BUILDER_CODES_REASON.NOT_TRACKED || reason === BUILDER_CODES_REASON.HISTORY_BEHIND;
    return (
      <StatusLine title={reason === BUILDER_CODES_REASON.NOT_TRACKED ? "No daily history for this builder" : "The daily history of this builder is not there"} action={settled ? undefined : { label: "Retry", onClick: read.refetch }}>
        {reasonText(reason)}.
      </StatusLine>
    );
  }

  const claim = data ? historyClaim(data) : undefined;
  const fees = data?.feesMedian;
  const users = data?.usersMedian;
  const few = <NoData reason="Too few days read to compare" />;
  const tip = (index: number) => {
    if (!data || !view) return null;
    const [day, value, wallets] = [data.days[index], data.fees[index], data.users[index]];
    return (
      <>
        <TipTitle>{dateText(day)}, UTC day</TipTitle>
        <TipLine>
          {value === null ? (
            day > data.lastDay ? "Its file is not read yet" : "Not read"
          ) : (
            <>
              <TipFigure label="Builder fees" value={usdText(value)} />
              {wallets !== null && <TipFigure label="Users" value={fullCountText(wallets)} />}
            </>
          )}
        </TipLine>
      </>
    );
  };

  return (
        <Panel
          id="builder-codes-history"
          title={HISTORY_TITLE}
          suffix={data ? spanText(data.days[0], data.lastDay) : "last 5 weeks"}
          capture={{ filename: "builder-codes-builder-history", claim }}
          figures={
            data &&
            view &&
            fees &&
            users && (
              <Figures>
                <Figure label={`Median day, last ${data.recentDays} days${view.recentRead < data.recentDays ? `, ${view.recentRead} read` : ""}`} value={fees.recent === null ? few : usdText(fees.recent)} sub={fees.before === null ? "in builder fees" : `${usdText(fees.before)} the ${view.beforeDays} days before`} />
                <Figure label="Change" value={fees.change === null ? few : changeText(fees.change)} sub={data.allFeesMedian.change === null ? undefined : `builders followed: ${changeText(data.allFeesMedian.change)}`} />
                <Figure label="Best 7 days, of the fees" value={data.best ? pctText(data.best.share) : <NoData reason="Too few days read to say it" />} sub={data.best ? `${pctText(data.best.evenShare)} if every day were equal` : undefined} />
                <Figure label="Users, median day" value={users.recent === null ? few : fullCountText(Math.round(users.recent))} sub={users.before === null ? undefined : `${fullCountText(Math.round(users.before))} before`} />
              </Figures>
            )
          }
          legend={
            data &&
            view &&
            (tables ? (
              <>
                <span>New users: never used this app before that day</span>
                <span>App fee: builder fees over volume, 1 bp is $1 on $10,000</span>
                {view.toCome.length > 0 && <span>{`${missingText(view.toCome)}: file still to come`}</span>}
              </>
            ) : (
              <>
                {data.best && <KeyMark opacity={1}>{`Its best 7 days in a row, ${spanText(data.best.from, data.best.to)}`}</KeyMark>}
                <KeyMark opacity={data.best ? QUIET : 1}>{data.best ? "The other days" : "Builder fees of the day"}</KeyMark>
                {view.toCome.length > 0 && <KeyMark hatched>{`${missingText(view.toCome)}: file still to come, one to three days after the day`}</KeyMark>}
                {view.missed.length > 0 && <KeyMark hatched>{`Not read: ${missingText(view.missed)}`}</KeyMark>}
                {data.firstDay === data.days[0] && data.daysRead < 35 && <span>{`First day on file: ${dateText(data.firstDay)}`}</span>}
                <span>Users of each day, never added up over days</span>
              </>
            ))
          }
          emptyLabel="No day of these weeks was read"
          skeleton="block"
          reserveHeight={320}
          {...state}
        >
          {data && tables && <DaysTable data={data} page={21} />}
          {data && view && !tables && (
            <div className={`grid grid-cols-1 gap-x-8 gap-y-5 ${view.usersChart ? "min-[1100px]:grid-cols-2" : ""}`}>
              <Chart name="Builder fees by day">
                <BuilderDayBars
                  days={data.days}
                  stacks={[
                    { key: "best", fill: "fill-series-1", values: view.bestFees },
                    { key: "others", fill: "fill-series-1", opacity: data.best ? QUIET : 1, values: view.otherFees },
                  ]}
                  height={220}
                  label={`Builder fees by day. ${claim}`}
                  formatAxis={formatUsdAxis}
                  formatTop={usdText}
                  tip={tip}
                />
              </Chart>
              {view.usersChart && (
                <Chart name="Users by day">
                  <BuilderDayBars days={data.days} stacks={[{ key: "users", fill: "fill-series-2", values: view.usersChart }]} height={220} label="Unique users of this builder by day" formatAxis={countAxis} formatTop={(value) => fullCountText(value)} tip={tip} />
                </Chart>
              )}
            </div>
          )}
        </Panel>
  );
}
