"use client";

import { SOURCES } from "@/components/socle/sources";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { ValidatorDetails, ValidatorsSet } from "@/services/validators";
import { nameText, Val } from "../shared/bits";
import { eventColumns, eventId, REST_NOTE } from "../shared/columns";
import { pastText } from "../shared/days";
import { againstMedianText, countText, dayText, hypeText, hypeWords, INACTIVE_NOTE, JAILED_NOTE, newcomerText, pctText, plural, scopeLine, scopeText, signedHypeText, stampText, STATUS_LABEL, WINDOW_WORDS } from "../shared/format";
import { BarRows, type HeadFigure } from "../shared/HeadFigures";
import { reasonText } from "../shared/labels";
import { ChapterTable, DAYS, NAMES_TEXT, PAIR_COLUMNS, ValidatorsReport, validatorsSources, type PairRow, type ValidatorsChapter } from "../shared/report";
import { originBars } from "./charts";
import { againstGroup, isSplit, neighbours, origin } from "./charts-model";
import { delegatorColumns, measureColumns, neighbourColumns, readingColumns, readingRows, shareText } from "./columns";
import { againstLast, earnedReason } from "./panels";

const LISTED = 10;

export function ValidatorReport({ data, set, onRetry }: { data: ValidatorDetails; /** The register of the Set tab; null while it is not read. */ set: ValidatorsSet | null; onRetry: () => void }) {
  const sources = validatorsSources();
  const chapters: ValidatorsChapter[] = [];
  const figures: HeadFigure[] = [];
  const { identity, glance, own, about, delegators, events, history } = data;
  const who = identity.data;
  const g = glance.data;
  let n = 0;

  if (g) {
    const cite = () => sources.cite("glance", "register of validators and rewards of the validator", glance);
    const status = who?.status ?? "active";
    const last = againstLast(g);
    // The stake of the last active validator is what the gap to it leaves.
    if (g.againstLastActive && g.againstLastActive.hype !== 0) {
      const other = g.hype - g.againstLastActive.hype;
      figures.push({
        id: "stake",
        caption: "Its stake beside the last active validator, HYPE",
        note: cite(),
        drawing: <BarRows rows={[{ id: "it", label: `This validator, rank ${countText(g.rank)}`, parts: [{ value: g.hype, ink: "blue" as const }], value: hypeText(g.hype) }, { id: "last", label: `Last active, rank ${countText(g.againstLastActive.rank)}`, parts: [{ value: other, ink: "grey" as const }], value: hypeText(other) }]} />,
      });
    }
    const change = g.change === null ? "" : g.change.hype === 0 ? `; its stake has not changed since ${dayText(g.change.from)}` : `; since ${dayText(g.change.from)} its stake ${g.change.hype < 0 ? "fell" : "rose"} by ${hypeWords(Math.abs(g.change.hype))}, rewards included`;
    chapters.push({
      id: "register",
      subject: "The validator",
      title: `It holds ${hypeWords(g.hype)} and ranks ${countText(g.rank)} of ${countText(g.registered)} by stake${change}.`,
      text: `${status === "jailed" ? `${JAILED_NOTE}. ` : status === "inactive" ? `${INACTIVE_NOTE}. ` : ""}${g.change ? "The change holds the rewards paid in between: it is not a net flow, and no cause is given." : `${reasonText(g.changeReason, "No earlier day of the register is kept yet")}: no change is given.`}`,
      figure: (
        <ChapterTable
          n={++n}
          caption="The validator in the register"
          note={`${g.change ? `Compared with the register kept on ${stampText(g.change.from)}. ` : ""}${cite()}`}
          columns={PAIR_COLUMNS}
          rows={[
            ...(who
              ? [
                  { label: "Name, as registered", value: <span className="whitespace-normal font-sans [overflow-wrap:anywhere]">{who.validator.withheld ? "Name withheld" : nameText(who.validator)}</span> },
                  { label: "Validator address", value: truncateAddress(who.validator.address) },
                  { label: "Signer", value: who.signer === who.validator.address ? <span className="font-sans">same address</span> : truncateAddress(who.signer) },
                  { label: "Status", value: <span className="font-sans">{STATUS_LABEL[who.status]}</span> },
                ]
              : []),
            { label: "Rank by stake", value: `${countText(g.rank)} of ${countText(g.registered)}` },
            { label: "Stake, HYPE", value: hypeText(g.hype) },
            { label: "Share of active stake", value: <Val text={pctText(g.share)} reason={reasonText(g.noRateReason)} /> },
            ...(last ? [{ label: `${last.label}, HYPE`, value: last.value }] : []),
            ...(g.change ? [{ label: `Change since ${dayText(g.change.from)}, HYPE`, value: signedHypeText(g.change.hype) }] : []),
            ...(about.data?.group ? [{ label: "Name group", value: <span className="font-sans">{`${about.data.group.label}, ${plural(about.data.group.validators, "validator")}`}</span> }] : []),
          ]}
          rowId={(row) => row.label}
        />
      ),
    });
    const earned = g.commissionEarned;
    const paid: PairRow[] = [
      { label: status === "active" ? "Commission" : "Commission, as registered", value: pctText(g.commission) },
      ...(g.againstMedian === null ? [] : [{ label: "Against the median of the active", value: againstMedianText(g.againstMedian) }]),
      { label: "Commission earned, 30 days, HYPE", value: earned ? hypeText(earned.hype) : <span className="whitespace-normal font-sans text-[12px] text-text-secondary">{earnedReason(g)}</span> },
      ...(g.rates ? (["day", "week", "month"] as const).map((id) => ({ label: `Reward rate, net, ${WINDOW_WORDS[id]}`, value: pctText(g.rates?.[id].net) })) : []),
      ...(g.uptime ? (["month", "week", "day"] as const).map((id) => ({ label: `Uptime, ${WINDOW_WORDS[id]}`, value: pctText(g.uptime?.[id]) })) : []),
    ];
    chapters.push({
      id: "pays",
      subject: "What it takes and pays",
      title: g.rates && g.uptime ? `Its commission is ${pctText(g.commission)} and its net reward rate over 24 hours ${pctText(g.rates.day.net)}, with an uptime of ${pctText(g.uptime.month)} over 30 days.` : `It is outside the active group: it has no reward rate and no uptime. Its registered commission is ${pctText(g.commission)}.`,
      text: `${g.rates ? "A rate is given by Hyperliquid for a window, net of commission, and is not a promise." : "A validator outside the active group pays its stakers nothing meanwhile."}${earned ? ` The commission earned is the sum of ${plural(earned.lines, "daily line")}, ${dayText(earned.from)} to ${dayText(earned.to)}.` : ""}`,
      figure: <ChapterTable n={++n} caption={g.rates ? "Commission, reward rate and uptime" : "Commission"} note={cite()} columns={PAIR_COLUMNS} rows={paid} rowId={(row) => row.label} />,
    });
  }
  if (own.data) {
    const d = own.data;
    chapters.push({
      id: "own",
      subject: "Own stake",
      title: d.hype === 0 ? "Its address delegates nothing to itself." : `It stakes ${hypeWords(d.hype)} of its own${d.shareOfItsStake === null ? "" : `, ${pctText(d.shareOfItsStake)} of its stake`}.`,
      text: `The documentation asks a validator for ${countText(d.minimumHype)} HYPE of its own to become active, locked for ${d.lockDays === 365 ? "one year" : plural(d.lockDays, "day")}. Other wallets of its operator are not counted.`,
      figure: (
        <ChapterTable
          n={++n}
          caption="Own stake against the documented minimum"
          note={sources.cite("own", "what the address of the validator delegates to itself", own)}
          columns={PAIR_COLUMNS}
          rows={[
            { label: "Own stake, HYPE", value: hypeText(d.hype) },
            { label: "Share of its stake", value: <Val text={pctText(d.shareOfItsStake)} reason="It has no stake" /> },
            { label: "Documented minimum, HYPE", value: countText(d.minimumHype) },
            { label: "Against the minimum, HYPE", value: d.againstMinimum === 0 ? "level" : `${hypeText(Math.abs(d.againstMinimum))} ${d.againstMinimum < 0 ? "below" : "above"}` },
          ]}
          rowId={(row) => row.label}
        />
      ),
    });
  }
  if (delegators.data) {
    const d = delegators.data;
    const cite = sources.cite("known", `delegations and histories of the ${countText(d.scope.read)} addresses`, delegators);
    const parts = g && who ? origin(d, own.data, g.hype, who.validator.address) : null;
    if (isSplit(parts)) figures.push({ id: "delegators", caption: "Who is behind its stake, as far as the addresses read go", note: `Of theirs: share of all that the address delegates. ${scopeLine(d.scope)}. ${cite}`, drawing: <BarRows max={1} rows={originBars(parts)} heads={{ label: "From", value: "Of its stake", more: "Of theirs" }} /> });
    chapters.push({
      id: "delegators",
      subject: "Known delegators",
      title: d.rows.length === 0 ? `None of the ${scopeText(d.scope)} read delegates to it.` : `${countText(d.rows.length)} of the ${scopeText(d.scope)} read ${d.rows.length === 1 ? "delegates" : "delegate"} ${hypeWords(d.hype)} to it${d.shareOfItsStake === null ? "" : `, ${shareText(d.hype, d.shareOfItsStake)} of its stake`}.`,
      text: `${scopeLine(d.scope)}. ${newcomerText(d.scope)}. The full list of its delegators is not known.`,
      figure: d.rows.length === 0 ? null : <ChapterTable n={++n} caption="Each of them" note={`Of theirs: share of all that the address delegates. ${cite}`} columns={delegatorColumns(false)} rows={d.rows} rowId={(row) => row.address} />,
    });
  }
  if (events.data) {
    const d = events.data;
    const net = d.delegatedLessUndelegated;
    const rows = d.rows.slice(0, LISTED);
    chapters.push({
      id: "events",
      wide: d.total > 0,
      subject: "Delegation events",
      title: d.total === 0 ? `The addresses read made no delegation event with it between ${dayText(d.from)} and ${dayText(d.to)}.` : `Over 30 days the addresses read ${d.delegated.events === 0 ? "delegated nothing to it" : `delegated ${hypeWords(d.delegated.hype)} to it`} and ${d.undelegated.events === 0 ? "undelegated nothing" : `undelegated ${hypeWords(d.undelegated.hype)}`}, moves included.`,
      text: d.total === 0 ? "Other addresses are not read." : `${net === null || net === 0 ? "" : `${net > 0 ? "They added" : "They withdrew"} ${hypeWords(Math.abs(net))} in all. `}${d.delegated.movedHype + d.undelegated.movedHype === 0 ? "None of it moved from or to another validator." : `${hypeText(d.delegated.movedHype)} came from other validators and ${hypeText(d.undelegated.movedHype)} went to others.`}${d.cutAddresses > 0 ? ` The history of ${plural(d.cutAddresses, "address", "addresses")} does not reach the start of the 30 days.` : ""}`,
      figure: d.total === 0 ? null : <ChapterTable n={++n} caption={rows.length < d.total ? `The ${countText(rows.length)} largest of ${countText(d.total)} events` : "Every event"} note={`${rows.some((row) => row.rest) ? `${REST_NOTE}. ` : ""}${sources.cite("known", `delegations and histories of the ${countText(d.scope.read)} addresses`, events)}`} columns={eventColumns(d.validators)} rows={rows} rowId={eventId} />,
    });
  }
  const rows = set?.table.data?.rows ?? null;
  if (set && rows && who) {
    const around = neighbours(rows, who.validator.address, g?.againstLastActive?.rank ?? null);
    const measures = againstGroup(rows, who.validator.address);
    const cite = () => sources.cite("set", "register of validators, every one", set.table);
    if (around) {
      const rank = around.find((one) => one.self)?.row.rank ?? 0;
      const above = around.find((one) => one.row.rank === rank - 1);
      const below = around.find((one) => one.row.rank === rank + 1);
      chapters.push({
        id: "standing",
        wide: true,
        subject: "Where it stands",
        title: above
          ? `It holds ${hypeText(above.gap)} HYPE less than the validator ranked above it${below ? `, and ${hypeText(-below.gap)} HYPE more than the one ranked below.` : ", and it is the last of the register."}`
          : below
            ? `No validator holds more: it has ${hypeText(-below.gap)} HYPE more than the one ranked second.`
            : "It is the only registered validator.",
        text: "The validators ranked around it, and the last of the active group.",
        figure: <ChapterTable n={++n} caption="The validators ranked around it" note={cite()} columns={neighbourColumns()} rows={around} rowId={(one) => one.row.validator.address} />,
      });
      if (measures.length > 0) {
        const commission = measures.find((one) => one.id === "commission");
        chapters.push({
          id: "group",
          wide: true,
          subject: "Against the active group",
          title: commission ? `It asks ${pctText(commission.own)} of commission; the median of the active validators is ${pctText(commission.median)}.` : "Beside the active validators.",
          text: "Commission, net reward rate over 24 hours and uptime over 30 days. A validator outside the active group has no rate and no uptime.",
          figure: <ChapterTable n={++n} caption="This validator against the active group" note={cite()} columns={measureColumns()} rows={measures} rowId={(row) => row.id} />,
        });
      }
    }
  }
  const kept = history.data;
  if (kept && kept.points.length > 0) {
    chapters.push({
      id: "days",
      wide: true,
      subject: "Day by day",
      title: `${plural(kept.points.length, "daily reading")} of its stake ${kept.points.length === 1 ? "is" : "are"} kept, since ${dayText(kept.since)}.`,
      text: "The stake holds the rewards paid in between: a change is not a net flow.",
      figure: <ChapterTable n={++n} caption="Its stake, status and commission at each reading, the newest first" note={sources.cite("days", kept.points.some((point) => point.status === null) ? `daily readings of the register, and the history of ${SOURCES.hypedexer.label} before them` : "daily readings of the register", history, DAYS)} columns={readingColumns} rows={readingRows(kept.points)} rowId={(row) => String(row.at)} />,
    });
  }
  return (
    <ValidatorsReport
      page={data.page}
      tab={who ? nameText(who.validator) : "One validator"}
      chapters={chapters}
      sources={sources}
      deck="Where this validator stands in the register, what it takes and what it pays, how much of its own HYPE it stakes and who is behind it among the addresses read."
      method={[
        `Stake, rank, status, commission, rate and uptime come from the register. ${NAMES_TEXT} The description of a validator is its own text and stays on the page.`,
        ...(kept ? [`The stake of each day: ${plural(kept.points.length, "reading")} so far. ${pastText(kept.points, (point) => point.status === null)}.`] : ["No earlier day of the register is kept yet."]),
      ]}
      figures={figures}
      onRetry={onRetry}
    />
  );
}
