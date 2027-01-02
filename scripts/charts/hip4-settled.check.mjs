// The chart of the Settled tab (share settled on Yes, 30-day rolling), worked out again from the recorded results by day.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { MIN_WINDOW_RESULTS, rollingYes, yesFacts } = await load("src/components/sections/hip4/settled/charts-model.ts");

for (const name of ["normal", "gap", "seeding", "provider-missing", "first-day"]) {
  const points = answer(`hip4/settled-${name}.json`).days.data.points;
  const windows = rollingYes(points);
  assert.equal(windows.length, Math.max(0, points.length - 29), `${name} no window before a full one`);
  // The model sums each window; this walks once with what comes in and what goes out.
  let yes = 0;
  let all = 0;
  let partial = 0;
  const expected = [];
  points.forEach((day, i) => {
    yes += day.yes;
    all += day.yes + day.no + day.fraction;
    partial += day.partial ? 1 : 0;
    const out = points[i - 30];
    if (out) {
      yes -= out.yes;
      all -= out.yes + out.no + out.fraction;
      partial -= out.partial ? 1 : 0;
    }
    if (i >= 29) expected.push({ at: day.at, yes, results: all, share: all >= MIN_WINDOW_RESULTS ? yes / all : null, partialDays: partial });
  });
  assert.deepEqual(windows, expected, name);
  const facts = yesFacts(windows);
  const shares = expected.map((window) => window.share).filter((share) => share !== null);
  if (shares.length === 0) assert.equal(facts, null);
  else {
    assert.equal(facts.lowest.share, Math.min(...shares));
    assert.equal(facts.highest.share, Math.max(...shares));
    assert.equal(facts.latest.share, shares[shares.length - 1]);
    assert.equal(facts.drawn, shares.length);
    assert.equal(facts.under, expected.length - shares.length);
    assert.equal(facts.partial, expected.filter((window) => window.share !== null && window.partialDays > 0).length);
  }
}

// The normal recording: 204 windows, some of them under the floor, every share between 0 and 1.
const normal = rollingYes(answer("hip4/settled-normal.json").days.data.points);
assert.equal(normal.length, 204);
assert.ok(yesFacts(normal).under > 0);
assert.ok(normal.every((window) => window.share === null || (window.share > 0 && window.share < 1)));

// No day, 29 days (no line yet), exactly 30, the floor, fractions in the whole, and a partial day.
const days = (count, day) => Array.from({ length: count }, (_, i) => ({ at: i, yes: 0, no: 0, fraction: 0, partial: false, ...day }));
assert.deepEqual(rollingYes([]), []);
assert.deepEqual(rollingYes(days(29, { yes: 5 })), []);
assert.equal(yesFacts([]), null);
assert.deepEqual(rollingYes(days(30, { yes: 1, no: 1 })), [{ at: 29, yes: 30, results: 60, share: 0.5, partialDays: 0 }]);
const thin = days(30, {});
thin[0] = { ...thin[0], yes: 10, no: 18, fraction: 1, partial: true };
assert.deepEqual(rollingYes(thin), [{ at: 29, yes: 10, results: 29, share: null, partialDays: 1 }]);
assert.equal(yesFacts(rollingYes(thin)), null);
thin[1] = { ...thin[1], fraction: 1 };
assert.equal(rollingYes(thin)[0].share, 10 / 30);

// Yes against No: each group's shares, worked out again from the facets of the list (the same results counted another way).
const { leanRows } = await load("src/components/sections/hip4/settled/charts-model.ts");
const recorded = answer("hip4/settled-normal.json");
const held = recorded.glance.data.results;
for (const grouping of ["byCategory", "byDeployer"]) {
  const groups = recorded.breakdown.data[grouping];
  const { rows, none } = leanRows(groups);
  assert.equal(rows.length + none.length, groups.length, grouping);
  assert.equal(rows.reduce((sum, row) => sum + row.results, 0), held, `${grouping} every result is in one group`);
  // Yes and No of the groups add up to the counts of the glance.
  assert.equal(rows.reduce((sum, row) => sum + Math.round(row.yesShare * row.results), 0), recorded.glance.data.byKind.yes);
  assert.equal(rows.reduce((sum, row) => sum + Math.round(row.noShare * row.results), 0), recorded.glance.data.byKind.no);
}
const by = Object.fromEntries(leanRows(recorded.breakdown.data.byDeployer).rows.map((row) => [row.deployer, row]));
assert.deepEqual([by.out.yesShare, by.out.few, by.fox.few, by.skew.few], [8 / 13, true, false, true]);
// A fraction is in the whole and in neither share.
assert.deepEqual([by.skew.yesShare, by.skew.noShare], [3 / 6, 1 / 6]);
assert.deepEqual(leanRows(recorded.breakdown.data.byDeployer).none.map((row) => row.deployer), ["port", "txyz"]);
assert.deepEqual(leanRows([]), { rows: [], none: [] });
