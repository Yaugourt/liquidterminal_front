// The column of a chart's scale holds its longest mark: with 12 px mono figures (7.2 px each), none reaches the drawing.
import assert from "node:assert/strict";
import { load } from "./load.mjs";

const { SCALE_PAD, scaleGutter } = await load("src/components/socle/charts/scale-gutter.ts");
for (const marks of [["$0", "$5B", "$10B"], ["-$164.2M", "$0"], ["0%", "100%"], ["0.1"]]) {
  const longest = Math.max(...marks.map((mark) => mark.length)) * 7.2;
  assert.ok(scaleGutter(marks) - SCALE_PAD >= longest, `${marks} need ${longest} px`);
  assert.ok(scaleGutter(marks) - SCALE_PAD - longest < 4, `${marks} leave an empty band`);
}
// A chart without a mark gives its whole width to the drawing.
assert.equal(scaleGutter([]), 0);
