"use client";

import type { ValidatorsStakers } from "@/services/validators";
import { Val } from "../shared/bits";
import { countText, dayText, hypeText, hypeWords, newcomerText, pctText, plural, scopeLine, stampText } from "../shared/format";
import { BarRows, type HeadFigure } from "../shared/HeadFigures";
import { ChapterTable, EVERY_ADDRESS, NAMES_TEXT, PAIR_COLUMNS, ValidatorsReport, validatorsSources, type ValidatorsChapter } from "../shared/report";
import { tierSplit } from "../shared/charts-model";
import { spread } from "./charts-model";
import { backingColumns, hasAll, NOT_COUNTED_NOTE, spreadColumns, stakerColumns, tierColumns, tierRows, topBars } from "./columns";

const LISTED = 30;

export function StakersReport({ data, onRetry }: { data: ValidatorsStakers; onRetry: () => void }) {
  const sources = validatorsSources();
  const chapters: ValidatorsChapter[] = [];
  const figures: HeadFigure[] = [];
  const { glance, list, backing, tiers, all } = data;
  const g = glance.data;
  const scope = g?.scope ?? list.data?.scope ?? null;
  const cite = () => sources.cite("known", `what each of the ${countText(scope?.read)} addresses delegates`, glance.data ? glance : list);
  let n = 0;

  if (g) {
    const bars = topBars(g.top);
    if (bars.length > 0) figures.push({ id: "top", caption: `How much of what the ${countText(g.scope.read)} delegate sits with the largest of them`, note: `${scopeLine(g.scope)}. ${cite()}`, drawing: <BarRows rows={bars} max={1} heads={{ label: "Addresses", value: `Of the ${countText(g.scope.read)}` }} /> });
  }
  if (all.data) {
    const bars = topBars(all.data.top);
    if (bars.length > 0) figures.push({ id: "all", caption: "How much of all the stake sits with the largest stakers", note: sources.cite("all", "all stakers", all, EVERY_ADDRESS), drawing: <BarRows rows={bars} max={1} heads={{ label: "Addresses", value: "Of all the stake" }} /> });
  }
  if (g) {
    const one = list.data?.rows.filter((row) => row.validators === 1).length;
    const none = list.data?.rows.filter((row) => row.validators === 0).length;
    chapters.push({
      id: "known",
      subject: "The largest stakers",
      title: `The ${countText(g.scope.read)} addresses read delegate ${hypeWords(g.delegatedHype)}${g.shareOfActive === null ? "" : `, ${pctText(g.shareOfActive)} of the active stake`}.`,
      text: `${scopeLine(g.scope)}, each read again since. ${newcomerText(g.scope)}.`,
      figure: (
        <ChapterTable
          n={++n}
          caption="The addresses read, in figures"
          note={cite()}
          columns={PAIR_COLUMNS}
          rows={[
            { label: "Delegated, HYPE", value: hypeText(g.delegatedHype) },
            { label: "Of active stake", value: <Val text={pctText(g.shareOfActive)} reason="The active stake is not read" /> },
            { label: "In staking, not delegated, HYPE", value: hypeText(g.undelegatedHype) },
            ...(one === undefined ? [] : [{ label: "Addresses that delegate to one validator only", value: countText(one) }]),
            ...(none === undefined ? [] : [{ label: "Addresses with nothing delegated", value: countText(none) }]),
          ]}
          rowId={(row) => row.label}
        />
      ),
    });
  }
  if (list.data && list.data.rows.length > 0) {
    const rows = list.data.rows.slice(0, LISTED);
    const [first] = rows;
    const ten = g?.top.find((row) => row.top === 10)?.share;
    chapters.push({
      id: "list",
      wide: true,
      subject: "The largest",
      title: `One of them delegates ${hypeWords(first.hype)}, ${pctText(first.share)} of what they all delegate${ten == null ? "" : `; the ten largest delegate ${pctText(ten)}`}.`,
      text: `The table gives the ${countText(rows.length)} largest, ranked by what they delegate now. Cumulative adds each address to the ones above it. This page reads no label for them.`,
      figure: <ChapterTable n={++n} caption={`The ${countText(rows.length)} largest of the addresses read`} note={cite()} columns={stakerColumns(list.data.scope.read, false)} rows={rows} rowId={(row) => row.address} />,
    });
  }
  const spreads = list.data ? spread(list.data.rows) : null;
  if (list.data && spreads) {
    const [one] = spreads.slots;
    chapters.push({
      id: "spread",
      subject: "Validators per address",
      title: `${countText(one.addresses)} of the ${countText(spreads.delegating)} addresses read that delegate use one validator only; they hold ${pctText(one.shareOfHype)} of what these addresses delegate.`,
      text: "The number of validators an address delegates to, by address and by HYPE. Other stakers are not counted.",
      figure: <ChapterTable n={++n} caption="The addresses read by the number of validators they use" note={cite()} columns={spreadColumns(spreads.slots.length)} rows={spreads.slots} rowId={(row) => String(row.validators)} />,
    });
  }
  if (backing.data) {
    const d = backing.data;
    chapters.push({
      id: "backing",
      wide: true,
      subject: "Who backs the validators",
      title: `${countText(d.overHalf)} of the ${countText(d.active)} active validators get more than half of their stake from these addresses.`,
      text: "Of active stake is over the stake of all active validators; of its stake is over the stake of that validator alone. The other addresses that delegate to them are not read one by one.",
      figure: <ChapterTable n={++n} caption="For each active validator, what the addresses read delegate to it" note={sources.cite("backing", "delegations of the addresses read and register of validators", backing)} columns={backingColumns(false)} rows={d.rows} rowId={(row) => row.validator.address} />,
    });
  }
  if (tiers.data) {
    const rows = tiers.data.rows;
    const known = (key: string) => rows.find((row) => row.key === key)?.known ?? null;
    const [diamond, platinum] = [known("diamond"), known("platinum")];
    const withAll = hasAll(rows);
    const [top] = tierSplit(rows, all.data?.underLowestTier ?? null) ?? [];
    chapters.push({
      id: "tiers",
      subject: "Staking tiers",
      title: diamond !== null && platinum !== null ? `${countText(diamond)} of the addresses read reach the Diamond tier and ${countText(platinum)} the Platinum tier.` : "What a stake takes off the trading fees.",
      text: `A tier is reached above its threshold and takes a part off the trading fees.${withAll ? " The last two columns count every staker." : ""}${top ? ` The ${top.label} tier is ${pctText(top.shareOfAddresses)} of the addresses and holds ${pctText(top.shareOfHype)} of the stake.` : ""}`,
      figure: <ChapterTable n={++n} caption="The staking tiers and the addresses that reach them" note={`${NOT_COUNTED_NOTE}. Thresholds and discounts: Hyperliquid documentation. ${withAll ? sources.cite("all", "all stakers", all, EVERY_ADDRESS) : cite()}`} columns={tierColumns(scope?.read ?? null, withAll)} rows={tierRows(rows, all.data?.underLowestTier ?? null)} rowId={(row) => row.key} />,
    });
  }
  if (all.data) {
    const d = all.data;
    const hundred = d.top.find((row) => row.top === 100)?.share;
    chapters.push({
      id: "all",
      subject: "Every staker",
      title: `${plural(d.stakers, "address", "addresses")} delegate HYPE; half of them delegate ${hypeText(d.medianHype)} HYPE or less${hundred == null ? "" : `, and the 100 largest hold ${pctText(hundred)} of the stake`}.`,
      text: `The mean is ${hypeWords(d.meanHype)}. An address is not a person: one may have several, and some hold the stake of many. This list is of ${stampText(d.writtenAt)}, so its 100 largest are not the addresses read one by one, listed on ${scope ? dayText(scope.listedAt) : "an earlier day"}.`,
      figure: (
        <ChapterTable
          n={++n}
          caption="The stake of every staker"
          note={sources.cite("all", "all stakers", all, EVERY_ADDRESS)}
          columns={PAIR_COLUMNS}
          rows={[
            { label: "Addresses that delegate", value: countText(d.stakers) },
            { label: "Delegated, HYPE", value: hypeText(d.hype) },
            { label: "Mean, HYPE", value: hypeText(d.meanHype) },
            { label: "Median, HYPE", value: hypeText(d.medianHype) },
            { label: "Addresses with 10 HYPE or less", value: countText(d.underLowestTier.addresses) },
            { label: "Their HYPE together", value: hypeText(d.underLowestTier.hype) },
          ]}
          rowId={(row) => row.label}
        />
      ),
    });
  }
  return (
    <ValidatorsReport
      page={data.page}
      tab="Stakers"
      chapters={chapters}
      sources={sources}
      deck="What the largest stakers delegate, to which validators, which fee tier their stake reaches, and how the stake is spread over every staker."
      method={[
        "The addresses read one by one are the largest stakers of the day given above. A share of an address is of what these addresses delegate; a share of a validator is of the active stake or of its own stake, as the column says.",
        `The figures over every staker come from the list of a public explorer, used only while its total is within 0.5% of the register. ${NAMES_TEXT}`,
      ]}
      figures={figures}
      onRetry={onRetry}
    />
  );
}
