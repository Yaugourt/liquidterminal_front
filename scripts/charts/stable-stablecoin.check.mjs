// The charts of the page of one stablecoin: the open interest of the HIP-3 DEXs that use it, and the median and busiest
// day of its pair. Worked out here another way than the models do.
import assert from "node:assert/strict";
import { answer, load } from "./load.mjs";

const { openInterestSplit } = await load("src/components/sections/stablecoins/stablecoin/charts-model.ts");
const { tradedDays } = await load("src/components/sections/stablecoins/shared/charts-model.ts");
const { wholeDays } = await load("src/components/sections/stablecoins/shared/traded-model.ts");

const usdc = answer("stable/stablecoin.usdc.json").role.data;
const split = openInterestSplit(usdc);
assert.deepEqual(split.rows.map((row) => row.name ?? row.dex), ["XYZ", "EntropyIO", "Paragon", "Markets By Kinetiq"], "the DEX with no open interest is left out");
assert.equal(split.totalUsd, usdc.dexs.reduce((sum, row) => sum + row.openInterestUsd, 0));
assert.equal(Math.round((split.rows[0].openInterestUsd / split.totalUsd) * 1000), 982);
assert.equal(openInterestSplit(answer("stable/stablecoin.usdt0.json").role.data), null, "one DEX with nothing open: no bars");
assert.equal(openInterestSplit(null), null);

const row = answer("stable/stablecoin.usdt0.json").deviation.data;
const days = tradedDays(row);
const whole = days.slice(1, -1).map((day) => day.usd).sort((a, b) => b - a);
const facts = wholeDays(days);
assert.equal(facts.count, whole.length);
assert.equal(facts.busiest.usd, whole[0]);
assert.equal(whole.filter((usd) => usd > facts.median).length, whole.filter((usd) => usd < facts.median).length, "as many days over the median as under");
assert.deepEqual(wholeDays([]), { count: 0, busiest: null, median: null });
