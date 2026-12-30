"use client";

import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { ValidatorDetails } from "@/services/validators";
import { nameText, Val } from "../shared/bits";
import { eventColumns, eventId, REST_NOTE } from "../shared/columns";
import { pastText } from "../shared/days";
import { againstMedianText, countText, dayText, hypeText, hypeWords, INACTIVE_NOTE, JAILED_NOTE, newcomerText, pctText, plural, scopeLine, scopeText, signedHypeText, stampText, STATUS_LABEL, WINDOW_WORDS } from "../shared/format";
import { BarRows, type HeadFigure } from "../shared/HeadFigures";
import { reasonText } from "../shared/labels";
import { ChapterTable, NAMES_TEXT, PAIR_COLUMNS, ValidatorsReport, validatorsSources, type PairRow, type ValidatorsChapter } from "../shared/report";
import { delegatorColumns, shareText } from "./columns";
import { againstLast, earnedReason } from "./panels";

const LISTED = 10;

export function ValidatorReport({ data, onRetry }: { data: ValidatorDetails; onRetry: () => void }) {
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
    if (d.rows.some((row) => (row.shareOfItsStake ?? 0) >= 0.0001)) figures.push({ id: "delegators", caption: "Where its stake comes from, as far as the addresses read go", note: `${scopeLine(d.scope)}. ${cite}`, drawing: <BarRows max={1} rows={d.rows.filter((row) => (row.shareOfItsStake ?? 0) >= 0.0001).slice(0, 5).map((row) => ({ id: row.address, label: truncateAddress(row.address), parts: [{ value: row.shareOfItsStake ?? 0, ink: "blue" as const }], value: pctText(row.shareOfItsStake) }))} heads={{ label: "Address", value: "Of its stake" }} /> });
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
  const kept = history.data;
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
