"use client";

import type { ValidatorsSet } from "@/services/validators";
import { nameText, Val } from "../shared/bits";
import { groupRows, shareColumns, thresholdRows } from "../shared/columns";
import { countText, hypeText, INACTIVE_NOTE, JAILED_NOTE, pctText } from "../shared/format";
import { BarRows, type HeadFigure } from "../shared/HeadFigures";
import { ChapterTable, NAMES_TEXT, PAIR_COLUMNS, ValidatorsReport, validatorsSources, type ValidatorsChapter } from "../shared/report";
import { citeRegister, largestBars } from "../shared/report-figures";
import { awayRows, commissionLanes, durationText, MINIMUM_OWN_HYPE, ownSummary } from "./charts-model";
import { classColumns, COMMISSION_NOTE, setReportColumns } from "./columns";
import { CLASS_LABEL } from "./labels";

export function SetReport({ data, onRetry }: { data: ValidatorsSet; onRetry: () => void }) {
  const sources = validatorsSources();
  const chapters: ValidatorsChapter[] = [];
  const figures: HeadFigure[] = [];
  const { glance, concentration, table, commissions } = data;
  let n = 0;

  if (table.data) {
    const bars = largestBars(table.data.rows);
    if (bars.length > 0) figures.push({ id: "largest", caption: `The ${countText(bars.length)} largest active validators, share of active stake`, note: sources.cite("table", "register of validators and own stake of each", table), drawing: <BarRows rows={bars} heads={{ label: "Validator", value: "Share" }} /> });
  }
  if (glance.data) {
    const d = glance.data;
    const row = (label: string, text: string) => ({ label, value: <Val text={text} reason="No active validator read" /> });
    chapters.push({
      id: "set",
      subject: "Validator set",
      title: `${countText(d.counts.registered)} validators are registered: ${countText(d.counts.active)} active, ${countText(d.counts.jailed)} jailed and ${countText(d.counts.inactive)} inactive.`,
      text: `Together the active ones hold ${hypeText(d.activeHype)} HYPE. ${countText(d.uptime.month.under100)} of them were under 100% uptime over 30 days.`,
      figure: (
        <ChapterTable
          n={++n}
          caption="The set and its active stake"
          note={citeRegister(sources, glance)}
          columns={PAIR_COLUMNS}
          rows={[
            row("Registered", countText(d.counts.registered)),
            row("Active", countText(d.counts.active)),
            row("Jailed", countText(d.counts.jailed)),
            row("Inactive", countText(d.counts.inactive)),
            row("Active stake, HYPE", hypeText(d.activeHype)),
            row("Largest active, HYPE", hypeText(d.largestHype)),
            row("Median active, HYPE", hypeText(d.medianHype)),
            row("Smallest active, HYPE", hypeText(d.smallestHype)),
          ]}
          rowId={(one) => one.label}
        />
      ),
    });
  }
  if (concentration.data) {
    const d = concentration.data;
    const of = (key: "third" | "twoThirds") => d.thresholds.find((row) => row.over === key);
    const [third, two] = [of("third"), of("twoThirds")];
    chapters.push({
      id: "concentration",
      subject: "Concentration",
      title: third && two ? `The ${countText(third.validators)} largest validators hold more than one third of the active stake; the ${countText(two.validators)} largest hold more than two thirds.` : "How the active stake is spread.",
      text: "More than one third of the active stake can block a quorum; a quorum is more than two thirds.",
      figure: <ChapterTable n={++n} caption="Validators needed, largest first" note={`Active validators only. ${citeRegister(sources, concentration)}`} columns={shareColumns("Threshold", false)} rows={thresholdRows(d)} rowId={(row) => row.id} />,
    });
  }
  if (table.data) {
    const rows = table.data.rows;
    const rates = glance.data?.rates.month;
    const own = ownSummary(rows);
    const { away, read } = awayRows(rows);
    const said = [
      own.active > 0 && `${countText(own.active - own.activeUnder)} of the ${countText(own.active)} active validators${own.notRead > 0 ? " whose own stake is read" : ""} hold at least the ${countText(MINIMUM_OWN_HYPE)} HYPE of their own that the documentation requires.`,
      away.length > 0 && `Over 30 days ${countText(away.length)} of ${countText(read)} missed time, the most ${nameText(away[0].row.validator)}: ${durationText(away[0].minutes)}, its share of the 30 days left out of its uptime.`,
    ].filter(Boolean);
    chapters.push({
      id: "table",
      subject: "Every validator",
      wide: true,
      title: rates && rates.lowest !== null && rates.highest !== null ? `The reward rate net of commission over 30 days runs from ${pctText(rates.lowest)} to ${pctText(rates.highest)} among the active validators.` : `The ${countText(rows.length)} registered validators, by stake.`,
      text: [...said, `${JAILED_NOTE}. ${INACTIVE_NOTE}. Neither has a share, a rate or an uptime: a dash stands there.`].join(" "),
      figure: <ChapterTable n={++n} caption="Every registered validator, by stake" note={`Stake in HYPE; share of the active stake; rate net of commission. ${COMMISSION_NOTE}. “None held”: the address of the validator delegates nothing to itself. ${sources.cite("table", "register of validators and own stake of each", table)}`} columns={setReportColumns} rows={rows} rowId={(row) => row.validator.address} />,
    });
  }
  if (concentration.data && concentration.data.groups.length > 0) {
    const d = concentration.data;
    const [first] = d.groups;
    chapters.push({
      id: "groups",
      subject: "Common name",
      title: `The validators whose name starts with “${first.label}” hold ${pctText(first.share)} of the active stake.`,
      text: "Grouped by name, not by operator: the chain records no operator.",
      figure: <ChapterTable n={++n} caption="The validators whose name starts with the same text, and the other active ones" note={citeRegister(sources, concentration)} columns={shareColumns("Set", true)} rows={groupRows(d)} rowId={(row) => row.id} />,
    });
  }
  if (commissions.data) {
    const classes = commissions.data.classes.filter((one) => one.rates !== null);
    const c = glance.data?.commission;
    if (classes.length > 0) {
      chapters.push({
        id: "commissions",
        subject: "Commission",
        title: c && c.median !== null && c.weighted !== null ? `The median commission of the active validators is ${pctText(c.median)}; weighted by stake it is ${pctText(c.weighted)}.` : "What the active validators keep.",
        text: `The commission is the part of the rewards a validator keeps before paying its stakers.${table.data ? ` Median stake of an active validator by class: ${commissionLanes(table.data.rows, classes).map((lane) => `${CLASS_LABEL[lane.key].toLowerCase()}, ${hypeText(lane.medianHype)} HYPE`).join("; ")}.` : ""}`,
        figure: <ChapterTable n={++n} caption="Active validators by class of commission" note={`Rate net of commission, lowest to highest of the class. ${citeRegister(sources, commissions)}`} columns={classColumns("month")} rows={classes} rowId={(row) => row.key} />,
      });
    }
  }
  return (
    <ValidatorsReport
      page={data.page}
      tab="All validators"
      chapters={chapters}
      sources={sources}
      deck="Who validates, with how much stake, what commission each takes, what delegating pays net of it, and how available each one was."
      method={[`Stake, share, rank, commission, rate and uptime come from one reading of the register. Own stake is what the address of a validator delegates to itself, read a few minutes apart. ${NAMES_TEXT}`]}
      figures={figures}
      onRetry={onRetry}
    />
  );
}
