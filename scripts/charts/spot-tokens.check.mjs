// The two charts of the Spot Tokens tab: the listed tokens by the quarter of their deploy, and the 24 hour volume by the
// age of the token. The expected figures are those the back wrote in other blocks of the same recording, or are worked
// out here from the ISO text of each deploy time.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { vintages, ageShares, vintagesDrawable, agesDrawable, quarterStart, stateOf, AGE_CLASSES } = await load("src/components/sections/spot/tokens/charts-model.ts");

const close = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
const data = answer("spot/tokens.json");
const rows = data.tokens.data.rows;
const readAt = data.tokens.readAt;

const born = vintages(rows, readAt);
const quarterOf = (at) => {
  const [year, month] = new Date(at).toISOString().split("-");
  return `${year} ${Math.ceil(Number(month) / 3)}`;
};
const expected = new Map();
for (const row of rows.filter((r) => r.deployedAt !== null)) {
  const entry = expected.get(quarterOf(row.deployedAt)) ?? [0, 0, 0, 0];
  entry[0] += 1;
  if (row.volume24h > 0) entry[1] += 1;
  if (row.volume24h === 0) entry[2] += 1;
  if (row.pairs === 0) entry[3] += 1;
  expected.set(quarterOf(row.deployedAt), entry);
}
assert.deepEqual(born.quarters.map((q) => [quarterOf(q.quarter), q.total, q.traded, q.quiet, q.noPair]), [...expected].sort().map(([key, value]) => [key, ...value]));
assert.ok(born.quarters.every((q) => q.traded + q.quiet + q.noPair + q.unknown === q.total), "every token is in one part");
assert.equal(born.dated + born.undated, data.glance.data.tokens.total);
assert.equal(born.traded + (rows.some((r) => r.deployedAt === null && r.volume24h > 0) ? 1 : 0), data.glance.data.base.traded, "the glance counts the traded tokens, PURR without a date among them");
assert.deepEqual(born.quarters.filter((q) => q.partial).map((q) => quarterOf(q.quarter)), [quarterOf(readAt)], "only the quarter of the read is partial");
assert.equal(vintagesDrawable(born), true);

const ages = ageShares(rows, readAt);
const spotVolume = data.basis.data.rows.reduce((sum, row) => sum + row.volume24h, 0);
assert.ok(close(ages.volume, spotVolume), "the tokens add up to the volume of the supply bases");
const barred = ages.classes.reduce((sum, c) => sum + c.volume, 0);
assert.ok(close(barred + ages.undatedVolume, spotVolume));
assert.equal(ages.classes.reduce((sum, c) => sum + c.traded, 0), ages.traded);
assert.equal(ages.traded + ages.undatedTraded, data.glance.data.base.traded);
assert.equal(ages.classes.reduce((sum, c) => sum + c.tokens, 0), born.dated);
// Another way: each dated token put in its class by the latest bound it is past.
const past = (row) => [730, 365, 90, 30, 0].find((days) => row.deployedAt <= readAt - days * 86_400_000) ?? 0;
for (const entry of ages.classes) {
  const own = rows.filter((r) => r.deployedAt !== null && past(r) === entry.minDays && r.volume24h > 0);
  assert.equal(entry.traded, own.length, entry.short);
  assert.ok(close(entry.volume, own.reduce((sum, r) => sum + r.volume24h, 0)), entry.short);
  assert.ok(close(entry.share, entry.volume / spotVolume));
  const top = [...own].sort((a, b) => b.volume24h - a.volume24h)[0];
  assert.equal(entry.largest?.name, top?.name);
}
assert.equal(agesDrawable(ages), true);

// Edges: nothing, one token, each state, the bounds of a class and of a quarter, most volume without a date.
assert.deepEqual(vintages([], readAt), { quarters: [], dated: 0, traded: 0, undated: 0 });
assert.equal(agesDrawable(ageShares([], readAt)), false);
const token = (over) => ({ name: "T", volume24h: 1, volumeReason: null, deployedAt: readAt, ...over });
assert.deepEqual([stateOf(token({})), stateOf(token({ volume24h: 0 })), stateOf(token({ volume24h: null, volumeReason: "no_pair" })), stateOf(token({ volume24h: null, volumeReason: "quote_only" }))], ["traded", "quiet", "noPair", "unknown"]);
assert.equal(quarterStart(Date.UTC(2025, 2, 31, 23, 59, 59, 999)), Date.UTC(2025, 0, 1));
assert.equal(quarterStart(Date.UTC(2025, 3, 1)), Date.UTC(2025, 3, 1));
const at = Date.UTC(2026, 11, 26);
const gap = vintages([token({ deployedAt: Date.UTC(2026, 0, 5) }), token({ deployedAt: Date.UTC(2026, 9, 5) })], at);
assert.deepEqual(gap.quarters.map((q) => q.total), [1, 0, 0, 1], "a quarter without a deploy is kept, empty");
assert.equal(vintagesDrawable(gap), false);
const bound = ageShares([token({ deployedAt: at - 30 * 86_400_000 })], at);
assert.deepEqual(bound.classes.map((c) => c.tokens), AGE_CLASSES.map((c) => (c.minDays === 30 ? 1 : 0)), "a token at a bound is in the class above");
const dark = ageShares([token({ deployedAt: null, volume24h: 9 }), ...Array.from({ length: 6 }, () => token({}))], at);
assert.equal(agesDrawable(dark), false, "most of the volume has no date: not drawn");
assert.equal(ageShares([token({ volume24h: 0 })], at).classes[0].share, null);
