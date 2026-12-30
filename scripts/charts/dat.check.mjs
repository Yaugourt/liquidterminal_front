// The charts of the DAT page added with the three views: what each company states over time, what it is worth, how fast it
// changes and how late it is known. Every expected figure is worked out here from the recorded statements, another way.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { delays, heldHistory, longestPace, paces, valueHistory } = await load("src/components/sections/dat/history.ts");
const { costRows } = await load("src/components/sections/dat/costs.ts");
const { paceText } = await load("src/components/sections/dat/format.ts");

const DAY = 86_400_000;
const close = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
const gap = (from, to) => (Date.parse(to) - Date.parse(from)) / DAY;

const data = answer("dat/overview.ok.json");
/** The figure kept for each day, by company: the change of a later one is counted from it. */
const kept = data.statements.filter((row) => row.change.kind !== "sameDay");
const lastBy = (companyId, day) => kept.filter((row) => row.companyId === companyId && row.asOf <= day).sort((a, b) => b.asOf.localeCompare(a.asOf))[0] ?? null;

// Each company: its last figure by each day, the latest one apart, up to the day the documents were checked.
{
  const held = heldHistory(data);
  assert.equal(held.days[0], data.statements.map((row) => row.asOf).sort()[0]);
  assert.equal(held.days.at(-1), data.checkedOn);
  assert.equal(held.lines.length, data.companies.length);
  for (const line of held.lines) {
    const latest = data.statements.find((row) => row.companyId === line.company.id && row.latest);
    for (const [index, day] of held.days.entries()) {
      assert.equal(line.values[index], day > latest.asOf ? null : (lastBy(line.company.id, day)?.hype ?? null), `${line.company.ticker} on ${day}`);
      assert.equal(line.since[index], day >= latest.asOf ? latest.hype : null);
    }
    for (const dot of line.dots) assert.ok(kept.some((row) => row.companyId === line.company.id && row.asOf === held.days[dot]));
    assert.equal(line.dots.length, kept.filter((row) => row.companyId === line.company.id).length);
  }
}

// The value: the figures of the day times the close; its two parts add up to the whole change.
{
  const value = valueHistory(data);
  const { days, usd } = data.closes.data;
  for (const [index, day] of days.entries()) {
    const amounts = data.companies.map(({ id }) => lastBy(id, day)?.hype).filter((hype) => hype !== undefined);
    assert.equal(value.counted[index], amounts.length, day);
    assert.ok(close(value.values[index] / usd[index], amounts.reduce((sum, hype) => sum + hype, 0)), day);
  }
  assert.ok(close(value.fromStatements + value.fromPrice, value.values.at(-1) - value.values[0]));
  // The sum of the glance is rounded as its roughest figure: the last day must round to it.
  assert.equal(Math.round(value.held.at(-1) / data.sum.roundedTo) * data.sum.roundedTo, data.sum.hype);
  assert.deepEqual(value.dots.map((index) => days[index]), [...new Set(kept.map((row) => row.asOf))].sort());
  assert.equal(value.highest.usd, Math.max(...value.values));
  for (const file of ["dat/overview.unavailable.json"]) assert.ok(valueHistory(answer(file)) === null || answer(file).closes.data !== null);
  assert.equal(valueHistory({ ...data, closes: undefined }), null, "an answer of before the closes has no value line");
}

// The pace: the difference of two figures over the days between them, and only for figures that follow each other.
{
  const all = paces(data);
  assert.equal(all.length, data.statements.filter((row) => row.change.kind === "changed").length);
  for (const pace of all) {
    const [from, to] = [lastBy(pace.company.id, pace.from), lastBy(pace.company.id, pace.to)];
    assert.deepEqual([from.asOf, to.asOf], [pace.from, pace.to]);
    assert.equal(pace.days, gap(pace.from, pace.to));
    // The API rounds a change as its roughest figure.
    assert.ok(Math.abs(to.hype - from.hype - pace.hype) <= pace.roundedTo, `${pace.company.ticker} ${pace.to}`);
    assert.ok(close(pace.perDay * pace.days, pace.hype));
  }
  const bars = longestPace(data);
  assert.ok(data.companies.every(({ id }) => all.filter((pace) => pace.company.id === id).length <= bars.length));
  assert.ok(bars.every((bar, index) => index === 0 || bar.from === bars[index - 1].to), "the bars follow each other");
  assert.equal(longestPace({ ...data, statements: [] }), null);
}
assert.equal(paceText({ perDay: 216_666.7, roundedTo: 100_000 }), "+220K", "a rounded change gives two digits");
assert.equal(paceText({ perDay: -2109.9, roundedTo: 1 }), "-2,110");
assert.equal(paceText({ perDay: 0, roundedTo: 1000 }), "0");

// The delays: every statement is one line, and none is published before its day.
{
  const all = delays(data);
  assert.equal(all.rows.length, data.statements.length);
  for (const { row, days } of all.rows) assert.equal(days, gap(row.asOf, row.publishedOn));
  assert.ok(all.rows.every(({ days }) => days >= 0));
  const waits = data.statements.map((row) => gap(row.asOf, row.publishedOn));
  assert.ok(waits.filter((wait) => wait <= all.median).length >= waits.length / 2);
  assert.ok(waits.filter((wait) => wait >= all.median).length >= waits.length / 2);
  assert.equal(all.longest.days, Math.max(...waits));
  assert.equal(delays({ ...data, statements: [] }), null);
}

// The costs: every published one, beside the close of its day.
{
  const rows = costRows(data);
  assert.equal(rows.length, data.statements.filter((row) => row.cost !== null).length);
  for (const { row, close: day, against } of rows) {
    const at = data.closes.data.days.indexOf(row.asOf);
    assert.equal(day, at === -1 ? null : data.closes.data.usd[at]);
    if (row.cost.perHypeUsd === null) assert.equal(against, null, "a total alone is never divided");
    else assert.ok(close((1 + against) * row.cost.perHypeUsd, day));
  }
  assert.ok(costRows({ ...data, closes: undefined }).every((row) => row.close === null));
}

// A company whose only statement repeats a day has no figure of its own: it has no line, and alone it gives no chart.
{
  const repeated = { ...data.statements[0], change: { kind: "sameDay" } };
  assert.equal(heldHistory({ ...data, statements: [repeated] }), null);
  assert.equal(valueHistory({ ...data, statements: [repeated] }), null);
}
