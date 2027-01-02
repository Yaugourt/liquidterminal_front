// The charts of the Priority fees Overview added with the three views: what a paying fill costs, the burn by weekday, how
// often against how much, and the running total. Every expected figure is worked out here from the recording, another way.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { COST_DAYS, COST_WINDOW, fillCosts, payerDots, PAYERS_TOP, runningBurn, TOTAL_RECENT, weekdayBurn, WEEKDAY_RECENT, WEEKDAY_WEEKS } = await load("src/components/sections/priority-fees/overview/charts-model.ts");

const DAY = 86_400_000;
const close = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
/** The median, another way: half of the smallest value with at least half at or under it plus the largest with at least half at or over it. */
const middle = (list) => {
  const sorted = [...list].sort((a, b) => a - b);
  return (sorted.find((_, index) => index + 1 >= sorted.length / 2) + sorted.findLast((_, index) => sorted.length - index >= sorted.length / 2)) / 2;
};

const data = answer("priority-fees/overview-normal.json");
const days = data.daily.data.days;
const full = days.filter((day) => !day.partial);

// What a fill pays: HYPE / fills, days without a count are holes, the middle looks back on seven days.
{
  const costs = fillCosts(days);
  const counted = full.filter((day) => day.fills > 0);
  assert.equal(costs.days.filter((day) => day.hype !== null).length, counted.length);
  assert.equal(costs.notCounted, costs.days.length - counted.length);
  assert.ok(costs.notCounted > 0, "the recording has days without a count: they must stay holes");
  for (const day of counted) {
    const drawn = costs.days.find((one) => one.day === day.day);
    assert.ok(close(drawn.hype * day.fills, day.hype), day.day);
    assert.ok(close(drawn.usd * day.fills, day.hype * day.closeUsd), day.day);
  }
  for (const [index, day] of costs.days.entries()) {
    const seen = costs.days.slice(Math.max(0, index - COST_WINDOW + 1), index + 1).flatMap((one) => (one.hype === null ? [] : [one.hype]));
    assert.equal(day.middleHype, day.hype === null || seen.length < 4 ? null : middle(seen), `${day.day}: middle of ${COST_WINDOW} days`);
  }
  const each = counted.map((day) => (day.hype * day.closeUsd) / day.fills);
  assert.ok(close(costs.usd.latest, middle(each.slice(-COST_DAYS))));
  assert.ok(close(costs.usd.before, middle(each.slice(-2 * COST_DAYS, -COST_DAYS))));
  assert.ok(close(costs.usd.highest.value, Math.max(...each)));
  // No close, no dollar; too few days, no chart; a running day is in nothing.
  assert.equal(fillCosts(days.map((day) => ({ ...day, closeUsd: null }))).usd, null);
  assert.equal(fillCosts(days.slice(0, 4)), null);
  assert.equal(fillCosts([]), null);
  assert.equal(fillCosts(full.slice(0, 10).map((day, i) => (i === 9 ? { ...day, partial: true } : day))).days.length, 9);
}

// The weekdays: every full day of the last weeks is one dot, under its own name.
{
  const week = weekdayBurn(days);
  const names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const nameOf = (day) => new Date(`${day}T12:00:00Z`).toUTCString().slice(0, 3);
  const last = Date.parse(full.at(-1).day);
  const kept = full.filter((day) => (last - Date.parse(day.day)) / DAY < WEEKDAY_WEEKS * 7);
  assert.equal(week.days, kept.length);
  for (const lane of week.lanes) {
    const own = kept.filter((day) => nameOf(day.day) === names[lane.weekday]);
    assert.deepEqual(lane.days.map((day) => day.day), own.map((day) => day.day), names[lane.weekday]);
    assert.equal(lane.median, middle(own.map((day) => day.hype)), `median of ${names[lane.weekday]}`);
  }
  assert.equal(week.highest.median, Math.max(...week.lanes.map((lane) => lane.median)));
  assert.equal(week.lowest.median, Math.min(...week.lanes.map((lane) => lane.median)));
  assert.equal(week.above, kept.filter((day) => day.hype > week.top).length);
  assert.ok(week.above <= Math.ceil(kept.length * 0.05), "the scale cuts one day in twenty at most");
  assert.equal(week.lanes.flatMap((lane) => lane.days).filter((day) => day.recent).length, WEEKDAY_RECENT);
  assert.equal(weekdayBurn(days.slice(0, 13)), null);
  assert.equal(weekdayBurn([]), null);
}

// The payers: HYPE a fill times the fills gives the HYPE back; the two groups share out the ranking.
for (const payers of [data.payers24h.data.rows, data.payers7d.data.rows]) {
  const dots = payerDots(payers);
  assert.equal(dots.rows.length, payers.filter((payer) => payer.fills > 0 && payer.hype > 0).length);
  for (const dot of dots.rows) {
    assert.equal(payers[dot.rank - 1].address, dot.address);
    assert.ok(close(dot.each * dot.fills, dot.hype));
  }
  const each = payers.map((payer) => payer.hype / payer.fills);
  assert.ok(close(dots.top.each, middle(each.slice(0, PAYERS_TOP))));
  assert.ok(close(dots.others.each, middle(each.slice(PAYERS_TOP))));
  assert.equal(dots.top.fills, middle(payers.slice(0, PAYERS_TOP).map((payer) => payer.fills)));
}
assert.equal(payerDots(data.payers24h.data.rows.slice(0, 19)), null);
// Ten values have two middle ones, 0.02478 and 0.03112: the median is between them, not the lower of the two.
assert.equal(payerDots(data.payers24h.data.rows).top.each.toFixed(4), "0.0279");

// The running total: its last value is the sum, it never goes down, a day not served adds nothing and is counted.
{
  const burn = runningBurn(days);
  const sum = full.reduce((total, day) => total + day.hype, 0);
  assert.ok(close(burn.total, sum));
  assert.ok(close(burn.totalUsd, full.reduce((total, day) => total + day.hype * day.closeUsd, 0)));
  assert.ok(burn.days.every((day, index) => index === 0 || day.total >= burn.days[index - 1].total));
  assert.ok(close(burn.recent, burn.total - burn.days.at(-TOTAL_RECENT - 1).total));
  const holed = runningBurn(full.filter((_, index) => index !== 5));
  assert.equal(holed.missing, 1);
  assert.equal(holed.days.length, burn.days.length);
  assert.equal(holed.days[5].hype, null);
  assert.ok(close(holed.total, sum - full[5].hype));
  assert.equal(runningBurn(days.map((day, index) => (index === 3 ? { ...day, closeUsd: null } : day))).totalUsd, null);
  assert.equal(runningBurn(days.slice(0, 6)), null);
}
