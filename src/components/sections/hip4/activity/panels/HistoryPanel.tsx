"use client";

import { useMemo, useState } from "react";
import type { DoorTarget } from "@/components/socle/DoorLink";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { Bars, type Mark } from "@/components/socle/charts/Bars";
import { WarnIcon } from "@/components/socle/panel-icons";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Hip4ActivityDays, Hip4ActivityHistory, Hip4ActivityStep } from "@/services/hip4";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { hip4Door } from "../../shared/doors";
import { dayWithYear, measureWords, MEASURES, perUserText } from "../labels";
import { daySlots, fillsPerUser, historyFacts, latestStep, measureOf, rangeSlots, splitFacts, type DaySlot, type Measure, type Range, type SplitFacts } from "../model";
import type { Hip4HistoryRead } from "../read";
import { UsersSplit } from "./UsersSplit";

const pick = (answer: Hip4ActivityHistory) => answer.days;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: Hip4ActivityDays) => data.points.length === 0;

const RANGES: ReadonlyArray<{ value: Range; label: string }> = [
  { value: "30d", label: "30d" },
  { value: "90d", label: "90d" },
  { value: "all", label: "All" },
];

/**
 * The latest step inside the days shown, on one line: the two days side by side, in fills and in buy notional, or in
 * users and fills per user in the Users view. The cause of a step is not read, and the line says so.
 */
function StepLine({ step, withUsers }: { step: Hip4ActivityStep; withUsers: boolean }) {
  const day = formatUtcDay(step.at);
  const before = fillsPerUser(step.before);
  const on = fillsPerUser(step.on);
  return (
    <p data-step-line className="mb-3 flex gap-2 text-[12px] leading-[18px] text-text-secondary">
      <span className="mt-[3px] shrink-0 text-warning">
        <WarnIcon />
      </span>
      <span>
        <b className="font-medium text-text-primary">{`Step on ${day}`}</b>
        {" · fills "}
        <b className="mono font-medium text-text-primary">{MEASURES[0].text(step.before.fills)}</b>
        {" the day before, "}
        <b className="mono font-medium text-text-primary">{MEASURES[0].text(step.on.fills)}</b>
        {" that day · "}
        {withUsers ? (
          <>
            {"users "}
            <b className="mono font-medium text-text-primary">{formatCount(step.before.users)}</b>
            {", then "}
            <b className="mono font-medium text-text-primary">{formatCount(step.on.users)}</b>
            {before !== null && on !== null && (
              <>
                {" · fills per user "}
                <b className="mono font-medium text-text-primary">{perUserText(before)}</b>
                {", then "}
                <b className="mono font-medium text-text-primary">{perUserText(on)}</b>
              </>
            )}
          </>
        ) : (
          <>
            {"buy notional "}
            <b className="mono font-medium text-text-primary">{formatUsdFigure(step.before.buyNotionalUsdc)}</b>
            {", then "}
            <b className="mono font-medium text-text-primary">{formatUsdFigure(step.on.buyNotionalUsdc)}</b>
          </>
        )}
        {" · cause not read"}
      </span>
    </p>
  );
}

/** What the tip of a day says: every measure of it, or that the series has no reading. */
function dayTip({ at, point }: DaySlot) {
  return (
    <>
      <TipTitle>{`${dayWithYear(at)}, UTC day`}</TipTitle>
      {point ? (
        <>
          <TipLine>
            <TipFigure label="Fills" value={formatCount(point.fills)} />
            <TipFigure label="Users" value={formatCount(point.users)} />
          </TipLine>
          <TipLine>
            <TipFigure label="Buy notional" value={formatUsdFigure(point.buyNotionalUsdc)} />
            <TipFigure label="Fees" value={formatUsdFigure(point.feesUsdc)} />
          </TipLine>
        </>
      ) : (
        "No reading"
      )}
    </>
  );
}

/** The figures of the Users view: the last day of both series, then how far each one moved over the days shown. */
function SplitFigures({ split }: { split: SplitFacts }) {
  const { last, users, perUser } = split;
  return (
    <Figures>
      <Figure label="Users, last full day" value={formatCount(last.users)} sub={`${formatUtcDay(last.at)}, UTC day`} />
      {last.perUser !== null && <Figure label="Fills per user, last full day" value={perUserText(last.perUser)} sub="average" />}
      <Figure label="Users, lowest to highest" size="sm" value={`${formatCount(users.lowest.value)} to ${formatCount(users.highest.value)}`} sub="days shown" />
      {perUser && <Figure label="Fills per user, lowest to highest" size="sm" value={`${perUserText(perUser.lowest.value)} to ${perUserText(perUser.highest.value)}`} sub="days shown" />}
    </Figures>
  );
}

/**
 * One measure per complete UTC day over 30 days, 90 days or the whole series (a switch reads nothing). The Users view
 * draws distinct users and fills per user one under the other: more users, or more fills each, is how the fills rise. A
 * day the fills step up is marked with a dashed line, and the latest one shown is put in words above the chart.
 * The HIP-4 Overview shows the same panel, with its door on this tab.
 */
export function HistoryPanel({ read, door = hip4Door("Overview") }: { read: Hip4HistoryRead; door?: DoorTarget }) {
  const [measure, setMeasure] = useState<Measure>("fills");
  const [range, setRange] = useState<Range>("90d");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.days.data ?? null;
  const all = useMemo(() => daySlots(data?.points ?? []), [data]);
  const slots = useMemo(() => rangeSlots(all, range), [all, range]);
  const facts = historyFacts(slots, measure);
  const words = measureWords(measure);
  const step = latestStep(data?.steps ?? [], slots);
  const marks: Mark[] = slots.flatMap((slot, index) => ((data?.steps ?? []).some((entry) => entry.at === slot.at) ? [{ index, text: formatUtcDay(slot.at) }] : []));
  const rangeText = range === "all" ? `all ${formatCount(slots.length)} days` : `${formatCount(slots.length)} days`;
  const holes = slots.filter((slot) => slot.point === null).length;
  const split = measure === "users" ? splitFacts(slots) : null;
  const claim = split
    ? `HIP-4 on ${formatUtcDay(split.last.at)}: ${formatCount(split.last.users)} distinct users${split.last.perUser === null ? "" : `, ${perUserText(split.last.perUser)} fills per user on average`}.`
    : facts
      ? `${words.head} on HIP-4: ${words.text(facts.last.value)} on ${formatUtcDay(facts.last.at)}, ${words.text(facts.average)} a day over ${formatCount(facts.days)} days.`
      : undefined;

  return (
    <Panel
      id="hip4-activity-history"
      title="Activity history"
      suffix={data ? `per UTC day, ${rangeText}` : "per UTC day"}
      controlWraps
      control={
        <span className="flex flex-wrap items-center gap-2">
          <PanelSegment label="Measure of the history" options={MEASURES} value={measure} onChange={setMeasure} />
          <PanelSegment label="Range of the history" options={RANGES} value={range} onChange={setRange} />
        </span>
      }
      capture={{ filename: "hip4-activity-history", claim }}
      figures={
        split ? (
          <SplitFigures split={split} />
        ) : (
          facts && (
            <Figures>
              <Figure label={`${words.head}, last full day`} value={words.text(facts.last.value)} sub={`${formatUtcDay(facts.last.at)}, UTC day`} />
              {facts.total !== null && <Figure label={`${formatCount(facts.days)}-day total`} size="sm" value={words.text(facts.total)} sub="complete days" />}
              <Figure label="Peak day" size="sm" value={words.text(facts.peak.value)} sub={`${formatUtcDay(facts.peak.at)}, UTC day`} />
            </Figures>
          )
        )
      }
      legend={
        <Legend
          items={[
            ...(measure === "users" ? [{ label: "Fills = users × fills per user" }, { label: "Each chart has its own scale, from zero" }] : [{ label: words.head, tone: "hip3" as const }]),
            ...(marks.length > 0 ? [{ label: "Dashed line: a day the fills step up" }] : []),
            ...(holes > 0 ? [{ label: measure === "users" ? "Gap in a line: a day with no reading" : "Hatched: a day with no reading" }] : []),
            ...(split && split.withoutUsers > 0 ? [{ label: "A day with no user has no fills per user" }] : []),
            { label: "Complete UTC days only" },
          ]}
        />
      }
      door={door}
      emptyLabel="No complete day yet"
      skeleton="block"
      reserveHeight={260}
      {...state}
    >
      {step && <StepLine step={step} withUsers={measure === "users"} />}
      {measure === "users" ? (
        <UsersSplit slots={slots} steps={data?.steps ?? []} rangeText={rangeText} />
      ) : (
        <Bars
          label={`${words.head} per UTC day over ${rangeText}`}
          from="end"
          bars={slots.map((slot) => ({ key: String(slot.at), value: slot.point ? measureOf(slot.point, measure) : null }))}
          axisText={words.axis}
          slotText={(index) => formatUtcDay(slots[index]?.at ?? 0)}
          marks={marks}
          tip={(index) => (slots[index] ? dayTip(slots[index]) : null)}
        />
      )}
    </Panel>
  );
}
