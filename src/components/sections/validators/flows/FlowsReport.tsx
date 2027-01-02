"use client";

import { truncateAddress } from "@/lib/formatters/numberFormatting";
import { useQueueHistory, type StakeEvent, type ValidatorsBlock, type ValidatorsFlows } from "@/services/validators";
import { ReportFigure } from "../../perpetuals/shared/report-parts";
import { nameText } from "../shared/bits";
import { ENOUGH_DAYS } from "../shared/days";
import { eventColumns, eventId, refsOf, REST_NOTE } from "../shared/columns";
import { countText, dayText, hypeText, hypeWords, newcomerText, pctText, plural, scopeLine, stampText, weekdayText } from "../shared/format";
import { movesByValidator } from "../shared/charts-model";
import { BarRows, type HeadFigure } from "../shared/HeadFigures";
import { ChapterTable, EVERY_ADDRESS, NAMES_TEXT, ValidatorsReport, validatorsSources, type ValidatorsChapter } from "../shared/report";
import { queueWeight } from "./charts-model";
import { bucketColumns, busiestDay, changeColumns, movesColumns, pendingColumns, pendingId, queueDayColumns, releaseColumns, windowColumns, windowRows } from "./columns";
import { QueueDaysChart } from "./QueueHistoryPanel";

const LISTED = 10;

export function FlowsReport({ data, onRetry }: { data: ValidatorsFlows; onRetry: () => void }) {
  const sources = validatorsSources();
  const chapters: ValidatorsChapter[] = [];
  const figures: HeadFigure[] = [];
  const { change, windows, queue, queueAll, events } = data;
  const scope = windows.data?.scope ?? queue.data?.scope ?? events.data?.scope ?? null;
  const cite = (block: ValidatorsBlock<unknown>) => sources.cite("known", `histories and withdrawals of the ${countText(scope?.read)} addresses`, block);
  const citeAll = () => sources.cite("all", "withdrawals of every address", queueAll, EVERY_ADDRESS);
  const history = useQueueHistory().data;
  let n = 0;

  for (const [id, block, who, note] of [["all", queueAll, "every address", queueAll.data ? citeAll() : ""], ["known", queue, `the ${countText(scope?.read)} addresses read`, queue.data ? cite(queue) : ""]] as const) {
    if (!block.data || block.data.withdrawals === 0) continue;
    figures.push({
      id,
      caption: `HYPE waiting to leave by release day, ${who}`,
      note: `* Part of a day. ${note}`,
      drawing: <BarRows rows={block.data.days.map((day) => ({ id: String(day.at), label: `${weekdayText(day.at)}${day.partial ? "*" : ""}`, parts: [{ value: day.hype, ink: "violet" }], value: day.hype === 0 ? "none" : hypeText(day.hype) }))} heads={{ label: "Release day, UTC", value: "HYPE" }} />,
    });
  }
  const waiting = queueAll.data ?? queue.data;
  if (waiting) {
    const top = busiestDay(waiting.days);
    const isAll = queueAll.data !== null;
    const weight = queueWeight(waiting);
    const ten = weight?.tops.find((row) => row.top === 10);
    chapters.push({
      id: "queue",
      wide: true,
      subject: "Waiting to leave",
      title: `${hypeWords(waiting.hype)} is waiting to leave staking${isAll ? "" : `, among the ${countText(scope?.read)} addresses read`}${top && top.hype > 0 ? `; the largest release day is ${dayText(top.at)}, with ${hypeText(top.hype)}` : ""}.`,
      text: `A withdrawal is released 7 days after it is started.${isAll && queue.data ? ` ${hypeText(queue.data.hype)} of it belongs to the ${countText(scope?.read)} addresses read one by one.` : ""}${ten ? ` The ten largest withdrawals hold ${pctText(ten.share)} of the queue.` : ""}`,
      figure: <ChapterTable n={++n} caption={`The ${countText(Math.min(LISTED, waiting.rows.length))} largest pending withdrawals`} note={`Of ${plural(waiting.withdrawals, "withdrawal")}. ${isAll ? citeAll() : cite(queue)}`} columns={pendingColumns} rows={waiting.rows.slice(0, LISTED)} rowId={pendingId} />,
    });
  }
  if (waiting && waiting.withdrawals > 0) {
    const isAll = queueAll.data !== null;
    const top = waiting.days.reduce((most, day) => (day.hype > most.hype ? day : most), waiting.days[0]);
    chapters.push({
      id: "release-days",
      subject: "Release days",
      title: `The most HYPE is released on ${dayText(top.at)}: ${hypeText(top.hype)}, in ${plural(top.withdrawals, "withdrawal")}.`,
      text: "The first day counts what is released after the reading, the last only withdrawals started before it.",
      figure: <ChapterTable n={++n} caption={`HYPE and withdrawals by release day, ${isAll ? "every address" : `the ${countText(scope?.read)} addresses read`}`} note={`* Part of a day. ${isAll ? citeAll() : cite(queue)}`} columns={releaseColumns} rows={waiting.days} rowId={(row) => String(row.at)} />,
    });
  }
  const kept = history?.data ?? null;
  if (history && kept && kept.days.length >= ENOUGH_DAYS) {
    const [first, last] = [kept.days[0], kept.days[kept.days.length - 1]];
    const cited = sources.cite("queueDays", "daily record of the withdrawals of every address", history, "Liquid Terminal");
    chapters.push({
      id: "queue-days",
      wide: true,
      subject: "The queue by day",
      title: `${hypeWords(last.queuedHype)} was waiting to leave staking on ${dayText(last.readAt)}, against ${hypeText(first.queuedHype)} on ${dayText(first.readAt)}.`,
      text: "The first reading of each UTC day, every address. The days before the record started cannot be read.",
      figure: (
        <div className="grid gap-7">
          <ReportFigure label={`Figure ${figures.length + 1}`} caption="HYPE waiting to leave staking, day by day" note={cited}>
            <QueueDaysChart d={kept} height={220} />
          </ReportFigure>
          <ChapterTable n={++n} caption="The last seven readings" note={cited} columns={queueDayColumns} rows={kept.days.slice(-7).reverse()} rowId={(row) => row.day} />
        </div>
      ),
    });
  }
  const moves = events.data ? movesByValidator(events.data) : null;
  if (events.data && moves && moves.moves > 0) {
    chapters.push({
      id: "moves",
      wide: true,
      subject: "Moves between validators",
      title: `Over 30 days the ${countText(events.data.scope.read)} addresses moved ${hypeWords(moves.hype)} from one validator to another, in ${plural(moves.moves, "move")}.`,
      text: `A move is inferred from an undelegation and a delegation. It did not leave staking.${moves.busiest ? ` One address, ${truncateAddress(moves.busiest.address)}, made ${countText(moves.busiest.moves)} of the moves, ${hypeText(moves.busiest.hype)} HYPE.` : ""}`,
      figure: <ChapterTable n={++n} caption="HYPE moved out of and into each validator, the most moved first" note={cite(events)} columns={movesColumns} rows={moves.rows} rowId={(row) => row.address} />,
    });
  }
  if (change.data) {
    const d = change.data;
    chapters.push({
      id: "change",
      wide: true,
      subject: "Stake change by validator",
      title: `Between ${dayText(d.from)} and ${dayText(d.to)} the stake of the validators ${d.changeHype < 0 ? "fell" : "rose"} by ${hypeWords(Math.abs(d.changeHype))}, rewards included: ${countText(d.rose)} rose, ${countText(d.fell)} fell and ${countText(d.unchanged)} did not move.`,
      text: "Two complete registers compared, every staker included. It is not a net flow, and no cause is given.",
      figure: <ChapterTable n={++n} caption={`The stake of each validator on ${dayText(d.from)} and ${dayText(d.to)}`} note={`The largest change first. ${sources.cite("change", `register now, against the one kept by Liquid Terminal on ${stampText(d.from)}`, change)}`} columns={changeColumns(d.from, d.to, null)} rows={d.rows} rowId={(row) => row.validator.address} />,
    });
  }
  if (windows.data) {
    const d = windows.data;
    const month = d.windows.month;
    chapters.push({
      id: "windows",
      subject: "Delegated and undelegated",
      title: `Over 30 days the ${countText(d.scope.read)} addresses delegated ${hypeText(month.delegated.hype)} HYPE and undelegated ${hypeText(month.undelegated.hype)}, moves left out; ${hypeText(month.moved.hype)} more moved between validators.`,
      text: "A move is an undelegation followed within 24 hours by a delegation of the same address to another validator. It did not leave staking.",
      figure: <ChapterTable n={++n} caption="HYPE delegated, undelegated and moved, three windows" note={`Windows end ${stampText(month.to)}.${month.cutAddresses > 0 ? ` The history of ${plural(month.cutAddresses, "address", "addresses")} does not reach the start of the 30 days.` : ""} ${cite(windows)}`} columns={windowColumns} rows={windowRows(d)} rowId={(row) => row.id} />,
    });
    const days = month.buckets;
    const most = (of: (day: (typeof days)[number]) => number) => days.reduce((top, day) => (of(day) > of(top) ? day : top));
    if (days.length > 0) {
      const [inDay, outDay, moveDay] = [most((day) => day.delegatedHype), most((day) => day.undelegatedHype), most((day) => day.movedHype)];
      chapters.push({
        id: "days",
        wide: true,
        subject: "Day by day",
        title: `Moves left out, the largest days are ${dayText(inDay.at)} for delegations (${hypeText(inDay.delegatedHype)}) and ${dayText(outDay.at)} for undelegations (${hypeText(outDay.undelegatedHype)}).`,
        text: moveDay.movedHype > 0 ? `The most HYPE moved between validators on ${dayText(moveDay.at)}: ${hypeText(moveDay.movedHype)}. A move is dated by its delegation.` : "No HYPE moved between validators.",
        figure: <ChapterTable n={++n} caption="The addresses read, day by day over 30 days, HYPE" note={`* Part of a day. Moves are in their own column only. ${cite(windows)}`} columns={bucketColumns} rows={days} rowId={(row) => String(row.at)} />,
      });
    }
  }
  if (events.data && events.data.rows.length > 0) {
    const d = events.data;
    const ref = refsOf(d.validators);
    const [first] = d.rows;
    const other = d.rows.find((row) => row.kind !== "moved");
    const words = (row: StakeEvent) =>
      row.kind === "moved" ? `a move of ${hypeWords(row.hype)} from ${row.from ? nameText(ref(row.from)) : "one validator"} to ${row.to ? nameText(ref(row.to)) : "another"}` : row.kind === "delegated" ? `a delegation of ${hypeWords(row.hype)}` : `an undelegation of ${hypeWords(row.hype)}`;
    const rows = d.rows.slice(0, LISTED);
    chapters.push({
      id: "events",
      wide: true,
      subject: "Largest events",
      title: `The largest event of the 30 days is ${words(first)}${first.kind === "moved" && other ? `; the largest that is not a move is ${words(other)}` : ""}.`,
      text: `A move is one row and is never new stake.${d.busiest ? ` One address, ${truncateAddress(d.busiest.address)}, made ${countText(d.busiest.events)} of the ${countText(d.total)} events.` : ""}`,
      figure: <ChapterTable n={++n} caption={`The ${countText(rows.length)} largest events`} note={`${rows.some((row) => row.rest) ? `${REST_NOTE}. ` : ""}${cite(windows.data ? windows : events)}`} columns={eventColumns(d.validators)} rows={rows} rowId={eventId} />,
    });
  }
  return (
    <ValidatorsReport
      page={data.page}
      tab="Flows"
      chapters={chapters}
      sources={sources}
      deck="What is waiting to leave staking and when, how the stake of each validator changed, and what the largest stakers delegated, undelegated and moved."
      method={[
        ...(scope ? [`Events come from the history of each of ${plural(scope.read, "address", "addresses")}, read one at a time. ${scopeLine(scope)}. ${newcomerText(scope)}. No source gives the events of every address.`] : []),
        `A move is inferred: the undelegation and the delegation are matched by amount, the oldest first. Release days are the start plus 7 days, in UTC. ${NAMES_TEXT}`,
      ]}
      figures={figures}
      onRetry={onRetry}
    />
  );
}
