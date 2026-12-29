// The two charts of the Spot Overview drawn from the volume by day: the share of HYPE/USDC and the volume by weekday.
// Every expected figure is worked out here from the raw recording, another way than the model does.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { shareDays, shareFacts, dayMarks, weekdayVolumes } = await load("src/components/sections/spot/overview/charts-model.ts");

const DAY = 86_400_000;
const close = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
/** The median as the smallest value with at least half at or under it, averaged with its mirror from the top. */
const middle = (list) => {
  const up = [...list].sort((a, b) => a - b);
  const low = up.find((value, index) => index + 1 >= up.length / 2);
  const high = [...up].reverse().find((value, index) => index + 1 >= up.length / 2);
  return (low + high) / 2;
};

for (const file of ["spot/overview.json", "spot/overview-partial-days.json"]) {
  const data = answer(file).days.data;
  const points = data.points;

  const days = shareDays(points);
  assert.equal(days.length, (points.at(-1).at - points[0].at) / DAY + 1, `${file}: a slot per day`);
  for (const point of points) {
    const day = days[(point.at - points[0].at) / DAY];
    assert.equal(day.at, point.at);
    // HYPE over the rest, turned back into a share.
    assert.ok(close(day.share, 1 / (1 + point.others / point.hypeUsdc)), `${file}: share of ${new Date(point.at).toISOString()}`);
  }
  const shares = points.map((p) => p.hypeUsdc / (p.hypeUsdc + p.others));
  const facts = shareFacts(days);
  assert.equal(facts.read, points.length);
  assert.equal(facts.missing, days.length - points.length);
  assert.equal(facts.last.at, Math.max(...points.map((p) => p.at)));
  assert.ok(close(facts.median, middle(shares)));
  assert.ok(close(facts.highest.share, Math.max(...shares)));

  const week = weekdayVolumes(data);
  const names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const nameOf = (at) => new Date(at).toUTCString().slice(0, 3);
  assert.equal(week.days, points.length);
  assert.equal(week.lanes.reduce((n, lane) => n + lane.days.length, 0), points.length, `${file}: every day is one dot`);
  for (const lane of week.lanes) {
    const own = points.filter((p) => nameOf(p.at) === names[lane.weekday]);
    assert.equal(lane.days.length, own.length, `${file}: ${names[lane.weekday]}`);
    assert.ok(close(lane.median, middle(own.map((p) => p.hypeUsdc + p.others))), `${file}: median of ${names[lane.weekday]}`);
  }
  const weekend = points.filter((p) => ["Sat", "Sun"].includes(nameOf(p.at))).map((p) => p.hypeUsdc + p.others);
  const others = points.filter((p) => !["Sat", "Sun"].includes(nameOf(p.at))).map((p) => p.hypeUsdc + p.others);
  assert.ok(close(week.weekend, middle(weekend)));
  assert.ok(close(week.week, middle(others)));
  assert.equal(week.lanes.flatMap((lane) => lane.days).filter((day) => day.recent).length, 7);
}

// Edges: nothing, one day, a missing day, a day without volume.
assert.deepEqual(shareDays([]), []);
assert.equal(shareFacts([]).median, null);
assert.deepEqual(weekdayVolumes({ points: [] }).lanes, []);
assert.equal(weekdayVolumes({ points: [] }).weekend, null);
// A day the source left at zero on both parts is not a day: it moves no median and is not counted.
{
  const at = (day) => Date.UTC(2026, 11, day);
  const days = weekdayVolumes({ points: [{ at: at(7), hypeUsdc: 4, others: 2 }, { at: at(14), hypeUsdc: 0, others: 0 }, { at: at(21), hypeUsdc: 0, others: 6 }] });
  assert.deepEqual([days.days, days.week, days.lanes.length], [2, 6, 1]);
}
const monday = Date.UTC(2026, 11, 7);
const one = [{ at: monday, hypeUsdc: 1, others: 3 }];
assert.equal(shareFacts(shareDays(one)).median, 0.25);
assert.deepEqual(weekdayVolumes({ points: one }).lanes.map((lane) => [lane.weekday, lane.median]), [[0, 4]]);
const holed = shareDays([...one, { at: monday + 2 * DAY, hypeUsdc: 0, others: 0 }]);
assert.deepEqual(holed.map((day) => day.share), [0.25, null, null], "a missing day and a day without volume are holes");
assert.equal(shareFacts(holed).missing, 2);
assert.deepEqual(dayMarks(31), [0, 15, 30]);
assert.deepEqual(dayMarks(0), []);
