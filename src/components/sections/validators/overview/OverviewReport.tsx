"use client";

import { SOURCES } from "@/components/socle/sources";
import type { ValidatorsOverview } from "@/services/validators";
import { nameText, Val } from "../shared/bits";
import { outsideColumns, shareColumns, groupRows, thresholdRows } from "../shared/columns";
import { countText, dayIn, dayText, hypeText, hypeWords, INACTIVE_NOTE, JAILED_NOTE, newcomerText, pctText, plural, scopeLine, stampText, WINDOW_WORDS } from "../shared/format";
import { BarRows, type HeadFigure } from "../shared/HeadFigures";
import { ChapterTable, DAYS, EVERY_ADDRESS, NAMES_TEXT, PAIR_COLUMNS, ValidatorsReport, validatorsSources, type ValidatorsChapter } from "../shared/report";
import { citeRegister, largestBars } from "../shared/report-figures";
import { largestReportColumns, statusColumns, statusRows } from "./columns";
import { ENOUGH_DAYS, pastText } from "../shared/days";
import { sameRates } from "./panels";

export function OverviewReport({ data, onRetry }: { data: ValidatorsOverview; onRetry: () => void }) {
  const sources = validatorsSources();
  const chapters: ValidatorsChapter[] = [];
  const figures: HeadFigure[] = [];
  const { glance, largest, concentration, known, queue, outside, changes, history, concentrationByDay } = data;
  let n = 0;

  if (largest.data && largest.data.rows.length > 0) {
    figures.push({ id: "largest", caption: `The ${countText(largest.data.rows.length)} largest active validators, share of active stake`, note: citeRegister(sources, largest), drawing: <BarRows rows={largestBars(largest.data.rows)} heads={{ label: "Validator", value: "Share" }} /> });
  }
  if (glance.data) {
    const d = glance.data;
    chapters.push({
      id: "staked",
      subject: "Staking at a glance",
      title: `${hypeWords(d.stakedHype)} is staked${d.shareOfSupply === null ? "" : `, ${pctText(d.shareOfSupply)} of the total supply`}.`,
      text: `${countText(d.counts.active)} validators are active, ${countText(d.counts.jailed)} jailed and ${countText(d.counts.inactive)} inactive.${d.shareOfSupply === null ? " The total supply is not read, so no share of it is given." : " The share is taken of the total supply, not of the circulating one."}`,
      figure: <ChapterTable n={++n} caption="Stake by status of the validator" note={sources.cite("glance", "register of validators and total supply of HYPE", glance)} columns={statusColumns} rows={statusRows(d)} rowId={(row) => row.id} />,
    });
    const day = d.rates.day;
    if (day.net !== null) {
      const same = sameRates(d.rates);
      chapters.push({
        id: "rate",
        subject: "Reward rate",
        title: `The reward rate net of commission is ${pctText(day.net)} over 24 hours${day.beforeCommission === null ? "" : `; before commission it is ${pctText(day.beforeCommission)}`}.`,
        text: `It averages the active validators by stake, moves with the total staked and is not a promise.${same ? " The 7 and 30 day windows read the same at two decimals." : ""}`,
        figure: (
          <ChapterTable
            n={++n}
            caption="Rates of the active validators, weighted by stake"
            note={sources.cite("glance", "register of validators and total supply of HYPE", glance)}
            columns={PAIR_COLUMNS}
            rows={[
              ...(["day", "week", "month"] as const).map((id) => ({ label: `Net, ${WINDOW_WORDS[id]}`, value: <Val text={pctText(d.rates[id].net)} reason="No rate over this window" /> })),
              { label: "Before commission, 24 hours", value: <Val text={pctText(day.beforeCommission)} reason="Not read" /> },
              { label: "Median commission", value: <Val text={pctText(d.medianCommission)} reason="Not read" /> },
            ]}
            rowId={(row) => row.label}
          />
        ),
      });
    }
  }
  if (largest.data && largest.data.rows.length > 0) {
    const rows = largest.data.rows;
    const last = rows[rows.length - 1];
    chapters.push({
      id: "largest",
      subject: "Stake by validator",
      title: `The ${countText(rows.length)} largest active validators hold ${pctText(last.cumulative)} of the active stake.`,
      text: `The largest is ${nameText(rows[0].validator)}, with ${hypeWords(rows[0].hype)}.`,
      figure: <ChapterTable n={++n} caption={`The ${countText(rows.length)} largest active validators`} note={`Cumulative: each with those above it, of the active stake. ${citeRegister(sources, largest)}`} columns={largestReportColumns} rows={rows} rowId={(row) => row.validator.address} />,
    });
  }
  if (concentration.data) {
    const d = concentration.data;
    const of = (key: "third" | "twoThirds") => d.thresholds.find((row) => row.over === key);
    const [third, two] = [of("third"), of("twoThirds")];
    chapters.push({
      id: "concentration",
      subject: "Concentration",
      title: third && two ? `The ${countText(third.validators)} largest validators hold more than one third of the active stake, the ${countText(two.validators)} largest more than two thirds.` : "How the active stake is spread.",
      text: `More than one third can block a quorum; a quorum is more than two thirds.${d.groups.length > 0 ? " A group is made by name, not by operator: the chain records none." : ""}`,
      figure: <ChapterTable n={++n} caption={d.groups.length > 0 ? "Validators needed, and the groups of one name" : "Validators needed, largest first"} note={`Active validators only. ${citeRegister(sources, concentration)}`} columns={shareColumns("Measure", false)} rows={[...thresholdRows(d), ...(d.groups.length > 0 ? groupRows(d) : [])]} rowId={(row) => row.id} />,
    });
  }
  if (known.data) {
    const d = known.data;
    const all = queue.data;
    chapters.push({
      id: "known",
      subject: "The largest stakers",
      title: `The ${plural(d.scope.read, "address", "addresses")} read ${d.scope.read === 1 ? "delegates" : "delegate"} ${pctText(d.shareOfActive) || hypeWords(d.activeHype)} of the active stake and ${d.scope.read === 1 ? "has" : "have"} ${hypeWords(d.waitingHype)} waiting to leave.`,
      text: `${scopeLine(d.scope)}. ${newcomerText(d.scope)}.${all ? ` Over every address, ${hypeWords(all.hype)} is waiting.` : ""}`,
      figure: (
        <ChapterTable
          n={++n}
          caption="What they delegate, and what is waiting to leave"
          note={`${sources.cite("known", `summaries of ${plural(d.scope.read, "address", "addresses")}`, known)}${all ? ` ${sources.cite("queue", "pending withdrawals of every address", queue, EVERY_ADDRESS)}` : ""}`}
          columns={PAIR_COLUMNS}
          rows={[
            { label: "Delegated by them to active validators, HYPE", value: hypeText(d.activeHype) },
            { label: "Of active stake", value: <Val text={pctText(d.shareOfActive)} reason="No active stake read" /> },
            { label: "Waiting to leave, HYPE", value: hypeText(d.waitingHype) },
            { label: "Addresses of them with a withdrawal waiting", value: countText(d.waitingAddresses) },
            ...(all ? [{ label: "Every address: waiting to leave, HYPE", value: hypeText(all.hype) }, { label: "Every address: released in the next 24 hours, HYPE", value: hypeText(all.next24h.hype) }] : []),
          ]}
          rowId={(row) => row.label}
        />
      ),
    });
  }
  if (outside.data && outside.data.rows.length > 0) {
    const rows = outside.data.rows;
    const c = changes.data;
    const moved = c ? c.entered.length + c.left.length : 0;
    chapters.push({
      id: "outside",
      subject: "Outside the active group",
      title: !c
        ? `${plural(rows.length, "validator")} ${rows.length === 1 ? "is" : "are"} outside the active group.`
        : moved === 0
          ? `No validator entered or left the active group between the registers of ${dayText(c.from)} and ${dayText(c.to)}.`
          : `${countText(c.entered.length)} entered the active group and ${countText(c.left.length)} left it between the registers of ${dayText(c.from)} and ${dayText(c.to)}.`,
      text: `${c ? `Two registers compared, not a journal of what happened between them.${moved > 0 ? ` Entered: ${c.entered.map(nameText).join(", ") || "none"}. Left: ${c.left.map(nameText).join(", ") || "none"}.` : ""}` : "No earlier day of the register is kept yet, so no change is given."} ${JAILED_NOTE}. ${INACTIVE_NOTE}.`,
      figure: <ChapterTable n={++n} caption="The validators outside the active group" note={`${c ? `Compared with the register of ${stampText(c.from)}. ` : ""}${citeRegister(sources, outside)}`} columns={outsideColumns} rows={rows} rowId={(row) => row.validator.address} />,
    });
  }
  const spread = concentrationByDay.data;
  // Both charts of the days are drawn from the same readings: one source.
  const citeDays = (block: typeof history | typeof concentrationByDay) => sources.cite("days", block.data?.backfilled ? `daily readings of the register, and the history of ${SOURCES.hypedexer.label} before them` : "daily readings of the register", block, DAYS);
  if (spread && spread.points.length >= ENOUGH_DAYS) {
    const [first, last] = [spread.points[0], spread.points[spread.points.length - 1]];
    const day = (at: number) => dayIn(at, last.at);
    chapters.push({
      id: "concentration-days",
      subject: "Concentration by day",
      title: `${spread.group} held ${pctText(first.groupShare)} of the stake on ${day(first.at)} and ${pctText(last.groupShare)} on ${day(last.at)}.`,
      text: `${first.third === last.third ? `${plural(last.third ?? 0, "validator")} held more than a third at both ends` : `${plural(first.third ?? 0, "validator")} held more than a third at first, ${countText(last.third)} at last`}. Here the stake is the one of every registered validator, active or not. ${pastText(spread.points, (point) => point.backfilled)}.${spread.backfilled > 0 ? " Validators of a past day that left since are in the total only." : ""}`,
      figure: (
        <ChapterTable
          n={++n}
          caption="The first reading and the last"
          note={citeDays(concentrationByDay)}
          columns={[
            { id: "measure", header: "Measure", width: "minmax(0,1fr)", cell: (row) => row.label },
            { id: "first", header: day(first.at), width: "108px", numeric: true, phone: true, cell: (row) => row.first },
            { id: "last", header: day(last.at), width: "88px", numeric: true, phone: true, cell: (row) => row.last },
          ]}
          rows={[
            { label: `Share of ${spread.group}`, first: pctText(first.groupShare), last: pctText(last.groupShare) },
            { label: "Fewest validators over a third", first: countText(first.third), last: countText(last.third) },
            { label: "Validators", first: countText(first.validators), last: countText(last.validators) },
            { label: "Staked HYPE", first: hypeText(first.hype), last: hypeText(last.hype) },
          ]}
          rowId={(row) => row.label}
        />
      ),
    });
  }
  const kept = history.data;
  return (
    <ValidatorsReport
      page={data.page}
      tab="Overview"
      chapters={chapters}
      sources={sources}
      deck="How much HYPE is staked, what staking pays net of commission, who holds the stake, what the largest stakers do and which validators are outside the active group."
      method={[
        `Stake, share, rank, rate and commission come from one reading of the register. A share is of the active stake. ${NAMES_TEXT}`,
        ...(kept ? [`The stake of each day: ${plural(kept.points.length, "reading")} so far. ${pastText(kept.points, (point) => point.active === null)}. ${citeDays(history)}`] : []),
      ]}
      figures={figures}
      onRetry={onRetry}
    />
  );
}
