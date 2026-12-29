// A spot alert must carry the token's real name on Hyperliquid (UBTC), whatever name the visitor reads or types
// ("BTC"), and PUMP, which names two tokens, must never be mapped without asking. Checked on the front's own mapping
// (src/components/socle/alerts/spot-names.ts) against the recorded answer of GET /spot/tokens.
// No test runner in the repo: run it with `pnpm run check:alert-names` (Node 22 strips types).
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

// The mapping imports a JSON file the way the app's bundler reads it, without an import attribute.
const hooks = `
  export async function load(url, context, next) {
    if (!url.endsWith(".json")) return next(url, context);
    const { source } = await next(url, { ...context, format: "json", importAttributes: { type: "json" } });
    return { format: "module", shortCircuit: true, source: "export default " + source };
  }`;
register("data:text/javascript," + encodeURIComponent(hooks));

const { spotCandidates, spotNameText } = await import(pathToFileURL(path.resolve("src/components/socle/alerts/spot-names.ts")).href);

const recorded = JSON.parse(readFileSync("scripts/fixtures/spot/tokens.json", "utf8"));
const rows = (recorded.response?.body ?? recorded).data.tokens.data.rows;
const listed = new Set(rows.filter((row) => row.price !== null).map((row) => row.name.toUpperCase()));

for (const [written, real] of [["BTC", "UBTC"], ["ETH", "UETH"], ["SOL", "USOL"], ["FARTCOIN", "UFART"]]) {
  assert.ok(listed.has(real), `${real} is in the recording`);
  for (const list of [listed, null]) {
    assert.deepEqual(spotCandidates(written.toLowerCase(), list), [real], `${written} means ${real}`);
    assert.deepEqual(spotCandidates(real, list), [real], `${real} stays ${real}`);
  }
  assert.equal(spotNameText(real), `${written} (${real})`);
}
for (const list of [listed, null]) {
  assert.deepEqual(spotCandidates("PUMP", list), ["PUMP", "UPUMP"], "PUMP offers both tokens");
  assert.deepEqual(spotCandidates("UPUMP", list), ["UPUMP"]);
}
assert.equal(spotNameText("PUMP"), "PUMP");
assert.equal(spotNameText("UPUMP"), "PUMP (UPUMP)");
assert.equal(spotNameText("USDT0"), "USDT0");
assert.deepEqual(spotCandidates("hype", listed), ["HYPE"]);
assert.deepEqual(spotCandidates("NOT-A-TOKEN", listed), []);
console.log("alert names: all checks passed");
