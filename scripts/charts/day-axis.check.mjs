// The labels of a daily chart (DayBars) never touch, whatever the length of the series and the width of its box.
import assert from "node:assert/strict";
import { load } from "./load.mjs";

const { LABEL_HALF, weeksBetweenLabels } = await load("src/components/socle/charts/day-axis.ts");
/** "29 Dec" at 12 px mono: six characters of 7.2 px. */
const LABEL = 6 * 7.2;

for (let days = 1; days <= 400; days++) {
  for (let width = 240; width <= 1200; width += 20) {
    const step = width / days;
    const every = 7 * weeksBetweenLabels(step);
    let last = -Infinity;
    for (let day = (days - 1) % every; day < days; day += every) {
      const x = Math.min(Math.max(day * step + step / 2, LABEL_HALF), width - LABEL_HALF);
      assert.ok(x - last >= LABEL, `${days} days in ${width} px: labels ${x - last} px apart`);
      last = x;
    }
  }
}
// A month on a phone keeps its label a week.
assert.equal(weeksBetweenLabels(326 / 30), 1);
