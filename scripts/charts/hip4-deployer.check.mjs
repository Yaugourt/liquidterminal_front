// The charts of one deployer's page (closing calendar, concentration, contracts per USDC locked), worked out again from
// the recordings.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { CALENDAR_DAYS, chartsOf, closingCalendar, concentration, median, turnover, turnoverCeiling } = await load("src/components/sections/hip4/deployer/charts-model.ts");

const page = (name) => answer(`hip4/deployer-${name}.json`);
const utcDay = (ms) => new Date(ms).toISOString().slice(0, 10);

for (const name of ["out", "skew", "fox", "protocol", "prices", "port", "txyz", "contexts-missing"]) {
  const { markets, head } = page(name);
  const rows = markets.data.rows;

  /* Calendar: the days counted by their ISO date, not by division. */
  const calendar = closingCalendar(rows, markets.readAt);
  const byDate = {};
  for (const row of rows) if (row.status === "live" && row.closesAt !== null) byDate[utcDay(row.closesAt)] = (byDate[utcDay(row.closesAt)] ?? 0) + 1;
  const shown = Object.fromEntries(calendar.days.filter((day) => day.markets > 0).map((day) => [utcDay(day.at), day.markets]));
  const cut = utcDay(markets.readAt + CALENDAR_DAYS * 86_400_000);
  assert.deepEqual(shown, Object.fromEntries(Object.entries(byDate).filter(([date]) => date < cut)), `${name} days`);
  assert.equal(calendar.busyDays, Object.keys(shown).length);
  assert.equal(calendar.drawn + calendar.later + calendar.awaiting + calendar.noTime, rows.length, `${name} every market drawn or counted`);
  if (calendar.days.length > 0) {
    assert.equal(utcDay(calendar.days[0].at), utcDay(markets.readAt));
    assert.equal(calendar.days.length, (calendar.days.at(-1).at - calendar.days[0].at) / 86_400_000 + 1, `${name} no day skipped`);
  }

  /* Concentration: the cumulative share from the head's own total, another source than the model's sum of rows. */
  const curve = concentration(rows);
  const volumes = rows.map((row) => row.contracts24h).filter((value) => value !== null && value > 0);
  if (volumes.length === 0) assert.equal(curve, null, `${name} no curve`);
  else {
    const total = head.data.contracts24h;
    const sorted = [...volumes].sort((a, b) => a - b).reverse();
    assert.equal(curve.shares.length, sorted.length);
    for (const at of [0, Math.floor(sorted.length / 2), sorted.length - 1]) {
      assert.ok(Math.abs(curve.shares[at] - sorted.slice(0, at + 1).reduce((a, b) => a + b, 0) / total) < 1e-9, `${name} share at ${at}`);
    }
    assert.ok(Math.abs(curve.shares.at(-1) - 1) < 1e-9);
    let held = 0;
    let half = 0;
    while (held < total / 2) held += sorted[half++];
    assert.equal(curve.half, half, `${name} half`);
    assert.equal(curve.untraded + curve.shares.length + curve.unread, rows.length);
  }

  /* Contracts per USDC locked. */
  const found = turnover(rows);
  assert.equal(found.points.length + found.empty + found.unread, rows.length);
  assert.equal(found.points.length, rows.filter((row) => row.contracts24h !== null && row.collateralUsdc > 0).length);
  for (const point of found.points.slice(0, 5)) {
    const row = rows.find((entry) => `${entry.kind}-${entry.id}` === point.id);
    assert.equal(point.ratio * row.collateralUsdc, point.ratio * point.collateral);
    assert.ok(Math.abs(point.ratio * row.collateralUsdc - row.contracts24h) < 1e-6);
  }
}

/* What is drawn, by the floor of five points. */
const drawn = (name) => chartsOf(page(name).markets.data.rows, page(name).markets.readAt);
assert.deepEqual(drawn("out"), { calendar: true, concentration: true, turnover: true });
assert.deepEqual(drawn("skew"), { calendar: true, concentration: true, turnover: true });
assert.deepEqual(drawn("fox"), { calendar: false, concentration: true, turnover: true });
assert.deepEqual(drawn("protocol"), { calendar: false, concentration: false, turnover: true });
assert.deepEqual(drawn("port"), { calendar: false, concentration: false, turnover: false });
assert.deepEqual(drawn("contexts-missing"), { calendar: true, concentration: false, turnover: false });

/* Edge cases. */
const DAY = 86_400_000;
const market = (id, patch) => ({ kind: "outcome", id, title: `m${id}`, category: "price", status: "live", closesAt: null, contracts24h: null, collateralUsdc: null, ...patch });
assert.deepEqual(closingCalendar([], 0), { days: [], drawn: 0, busyDays: 0, awaiting: 0, later: 0, noTime: 0 });
const calendar = closingCalendar([market(1, { closesAt: 2 * DAY + 5 }), market(2, { status: "awaiting", closesAt: 1 }), market(3), market(4, { closesAt: 100 * DAY })], 5);
assert.deepEqual(calendar, { days: [{ at: 0, markets: 0 }, { at: DAY, markets: 0 }, { at: 2 * DAY, markets: 1 }], drawn: 1, busyDays: 1, awaiting: 1, later: 1, noTime: 1 });
assert.equal(concentration([]), null);
assert.equal(concentration([market(1, { contracts24h: 0 }), market(2)]), null);
assert.deepEqual(concentration([market(1, { contracts24h: 8 }), market(2, { contracts24h: 0 }), market(3)]), { shares: [1], half: 1, untraded: 1, unread: 1 });
assert.deepEqual(concentration([market(1, { contracts24h: 1 })], 4), { shares: [0.25], half: null, untraded: 0, unread: 0 });
assert.deepEqual(turnover([market(1, { contracts24h: 0, collateralUsdc: 4 }), market(2, { contracts24h: 3, collateralUsdc: 0 }), market(3, { contracts24h: 3 })]), {
  points: [{ id: "outcome-1", title: "m1", category: "price", contracts: 0, collateral: 4, ratio: 0 }],
  empty: 1,
  unread: 1,
});
assert.equal(median([1, 2, 3, 4]), null);
assert.equal(median([5, 1, 4, 2, 3]), 3);
assert.equal(median([6, 1, 5, 2, 4, 3]), 3.5);
assert.equal(turnoverCeiling([]), 1);
assert.equal(turnoverCeiling([0, 0, 0]), 1);
assert.equal(turnoverCeiling([1, 1, 1.5, 1.6]), 2);
assert.equal(turnoverCeiling([...Array(99).fill(3), 900]), 5);
