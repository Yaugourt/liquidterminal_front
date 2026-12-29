// Checks the switch of the rebuilt sections (src/lib/moved-pages.ts) with every section open, whatever the status file says:
// - each new address is a page of the app and is not itself an old address (no chain of redirects);
// - `currentHref` and the redirects of next.config.js send an old address to the same place, or both leave it alone;
// - the rows of a section work when it is the only one open;
// - with the real status file, a section that is not `v2` still has its old pages;
// - the two addresses that need a lookup (src/lib/moved-lookups.ts) pick the right page or none;
// - our own links to an old page go through `currentHref`, so no click of ours lands on a redirect.
// No test runner in the repo: run it with `node scripts/check-section-switch.mjs` (Node 22 strips types).
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import pathToRegexp from "next/dist/compiled/path-to-regexp/index.js"; // the matcher Next gives its redirects to

// The app imports its JSON without an attribute, which Node asks for.
registerHooks({
  resolve: (specifier, context, next) => (specifier.endsWith(".json") ? { ...next(specifier, { ...context, importAttributes: { type: "json" } }), importAttributes: { type: "json" } } : next(specifier, context)),
});

const { activeMoves, currentHref } = await import(pathToFileURL(path.resolve("src/lib/moved-pages.ts")).href);
const { hip4OutcomePath, spotTokenIdShown } = await import(pathToFileURL(path.resolve("src/lib/moved-lookups.ts")).href);
const rows = JSON.parse(readFileSync("src/lib/moved-pages.json", "utf8"));
const status = JSON.parse(readFileSync("src/lib/section-status.json", "utf8"));
const open = activeMoves(rows, Object.fromEntries(Object.keys(status).map((id) => [id, "v2"])));
const closed = activeMoves(rows, Object.fromEntries(Object.keys(status).map((id) => [id, "preview"])));

// 1. The two files.
for (const [id, word] of Object.entries(status)) assert.ok(["legacy", "preview", "v2"].includes(word), `${id}: "${word}" is not a status`);
for (const row of rows) assert.ok(row.section in status, `${row.from}: unknown section "${row.section}"`);

// 2. The new address of each row is a page. Route groups are transparent, `:name` is a `[segment]`.
const pages = readdirSync("src/app", { recursive: true })
  .map(String)
  .filter((file) => path.basename(file) === "page.tsx")
  .map((file) => `/${path.dirname(file)}`.replace(/\/\([^)]+\)/g, "").replace(/\[[^\]]+\]/g, "[]") || "/");
for (const row of rows) {
  const target = row.to.split("?")[0].replace(/:[A-Za-z]+/g, "[]");
  assert.ok(pages.includes(target), `${row.from}: ${row.to} is not a page`);
  assert.equal(currentHref(row.to.replace(/:[A-Za-z]+/g, `0x${"a".repeat(40)}`), open), row.to.replace(/:[A-Za-z]+/g, `0x${"a".repeat(40)}`), `${row.to} redirects again`);
}

// The old pages of a section stay until its status is `v2`: its redirects are off before that, so its old addresses, still
// linked and indexed, would answer 404. A pull request that removes them too early fails here.
const REGEXED = /:[A-Za-z]+(?:\((?:[^()]|\([^()]*\))+\))?/g;
for (const row of rows) {
  if (status[row.section] === "v2") continue;
  const old = row.from.replace(REGEXED, "[]");
  assert.ok(pages.includes(old), `${row.from}: its page is gone while "${row.section}" is "${status[row.section]}". Remove it only once the section is "v2" in src/lib/section-status.json`);
}

// The short address of each section answers: a page, or a redirect of next.config.js to its first tab.
const config = readFileSync("next.config.js", "utf8");
for (const id of Object.keys(status)) assert.ok(pages.includes(`/${id}`) || config.includes(`source: '/${id}',`), `/${id} leads nowhere`);

// 3. The links of the site and the redirects agree.
const PARAM = /:[A-Za-z]+\((?:[^()]|\([^()]*\))+\)/g;
const ADDRESS = "0xdfc24b077bc1425ad1dea75bcb6f8158e10df303";
const redirected = (address) => {
  for (const row of rows) {
    const found = pathToRegexp.match(row.from, { sensitive: false })(address);
    if (found) return Object.entries(found.params).reduce((to, [name, value]) => to.replace(`:${name}`, value), row.to);
  }
  return address;
};
// Pages with no replacement, and the two found by a lookup: no row may catch them.
const UNMOVED = ["/market", "/market/trades", "/market/tracker", "/market/perp/BTC", "/market/perpdex/xyz/SP500", "/market/spot/PURR", "/market/hip4/%23120"];
const samples = [...rows.map((row) => row.from.replace(PARAM, ADDRESS)), ...UNMOVED, "/explorer/vaults/not-an-address", "/market/builders/0x12", "/explorer", "/ecosystem/project/12", "/ecosystem/publicgoods/pending", "/hype"];
for (const sample of samples) {
  assert.equal(currentHref(sample, open), redirected(sample), `${sample}: the link and the redirect differ`);
  assert.equal(currentHref(sample, closed), sample, `${sample}: moved while its section is closed`);
}
assert.equal(currentHref(`/explorer/vaults/${ADDRESS}?view=report#top`, open), `/vaults/vault?address=${ADDRESS}&view=report#top`);
assert.equal(currentHref("/explorer/validator?tab=all", open), "/validators/overview?tab=all");
for (const address of UNMOVED) assert.equal(currentHref(address, open), address, `${address}: no row may move it`);
assert.equal(currentHref("/market/perpdex/xyz?view=report#top", open), "/hip3/dexs/xyz?view=report#top");
assert.equal(currentHref("/market/perp/auction", open), "/hip3/auctions");
assert.equal(currentHref("/market/spot/auction", open), "/spot/launches");

// 4. One section open alone: its rows move, no other row does, and no destination moves again.
for (const section of Object.keys(status)) {
  const alone = activeMoves(rows, { [section]: "v2" });
  for (const row of rows) {
    const from = row.from.replace(PARAM, ADDRESS);
    const to = currentHref(from, alone);
    assert.equal(to !== from, row.section === section, `${from} with only ${section} open`);
    assert.equal(currentHref(to, alone), to, `${from} with only ${section} open: ${to} moves again`);
  }
}

// 5. The redirects next.config.js gives Next, with every section open, each alone and all closed: the rows that count are
// there, and no redirect lands on another one.
const require = createRequire(path.resolve("next.config.js"));
const statusFile = require.resolve("./src/lib/section-status.json");
const redirectsWith = async (words) => {
  require.cache[statusFile] = { id: statusFile, filename: statusFile, loaded: true, exports: words };
  delete require.cache[require.resolve("./next.config.js")];
  return require("./next.config.js").redirects();
};
const sectionIds = Object.keys(status);
const wordsFor = (opened) => Object.fromEntries(sectionIds.map((id) => [id, opened.includes(id) ? "v2" : "preview"]));
for (const opened of [sectionIds, [], ...sectionIds.map((id) => [id])]) {
  const redirects = (await redirectsWith(wordsFor(opened))).filter((redirect) => !redirect.has);
  const label = opened.length === 1 ? `only ${opened[0]} open` : `${opened.length} sections open`;
  for (const row of rows) {
    const given = redirects.some((redirect) => redirect.source === row.from && redirect.destination === row.to);
    assert.equal(given, opened.includes(row.section), `${row.from}: redirect with ${label}`);
  }
  for (const redirect of redirects) {
    const landing = redirect.destination.replace(/:[A-Za-z]+\*?/g, ADDRESS);
    const again = redirects.find((other) => pathToRegexp.match(other.source, { sensitive: false })(landing));
    assert.ok(!again, `${redirect.source} -> ${redirect.destination} is redirected again by ${again?.source} (${label})`);
  }
}

// 6. The two lookups.
const pair = (name, tokenId, volume) => ({ name, tokenId, volume });
assert.equal(spotTokenIdShown([pair("PUMP", "0xb", 0), pair("PUMP", "0xa", 5)], "pump"), "0xa", "the most traded of a shared name");
assert.equal(spotTokenIdShown([pair("HYPE", "0xa", 5), pair("HYPE", "0xa", 5)], "HYPE"), "0xa", "two pairs of one token");
assert.equal(spotTokenIdShown([pair("X", "0xa", 0), pair("X", "0xb", 0)], "X"), null, "two tokens nothing tells apart");
assert.equal(spotTokenIdShown([pair("HYPE", "0xa", 5)], "NOPE"), null);
for (const [coin, page] of [["#120", "/hip4/outcome/12"], ["#121", "/hip4/outcome/12"], ["#1", "/hip4/outcome/0"], ["#122", null], ["120", null], ["#12a", null], ["", null]]) {
  assert.equal(hip4OutcomePath(coin), page, `HIP-4 coin ${coin}`);
}

// 7. Our links. The old pages keep their own: they go away with them.
const OWN = [
  "src/app/(app)/explorer/vaults", "src/app/(app)/explorer/validator", "src/app/(app)/explorer/priority-fees", "src/app/(app)/market/builders", "src/app/(app)/market/portfolio-margin", "src/app/(app)/ecosystem",
  "src/components/explorer/vault/", "src/components/explorer/validator/", "src/components/market/builders/", "src/components/ecosystem/",
  // Perpetuals, HIP-3, Spot and HIP-4: only the pages a row redirects whatever the address. The token, coin and asset
  // pages beside them stay reachable, so their links are checked.
  "src/app/(app)/explorer/liquidations/", "src/app/(app)/market/perp/page.tsx", "src/app/(app)/market/perp/auction/",
  "src/app/(app)/market/perpdex/page.tsx", "src/app/(app)/market/perpdex/[dex]/(overview)/",
  "src/app/(app)/market/spot/page.tsx", "src/app/(app)/market/spot/auction/", "src/app/(app)/market/hip4/page.tsx",
];
// The components of those pages alone: skipped like them, and nothing that stays may import them.
const REPLACED = ["explorer/liquidation", "market/auction", "market/common", "market/perp", "market/perpDex", "market/spot"];
OWN.push(...REPLACED.map((folder) => `src/components/${folder}/`));
// Where an old address is data, not a link: the registry, the badges of the old tabs, the metadata of the old pages, the
// sitemap filter; and the two lists that pass every row through `currentHref` when they are read.
const DATA = ["src/lib/moved-lookups.ts", "src/lib/moved-lookups.server.ts", "src/services/search/api.ts", "src/services/xp/taskRoutes.ts", "src/lib/sidebar-config.ts", "src/lib/seo.ts", "src/lib/moved-pages.ts", "src/hooks/useSidebarBadges.ts", "src/app/sitemap.ts", "src/app/llms.txt/route.ts"];
const olds = rows.map((row) => row.from.split("/:")[0]).filter((address) => address !== "/hype/overview");
// `<old>/<something>` addresses no row holds: a lookup finds the new page (the layouts of these pages), or the page stays.
// A row added for one of them brings its links back under the check.
const NO_ROW = ["/ecosystem/project", "/market/spot", "/market/hip4", "/market/perp"];
for (const address of NO_ROW) assert.equal(currentHref(`${address}/${ADDRESS}`, open), `${address}/${ADDRESS}`, `${address}/: a row moves it, take it out of NO_ROW`);
// The same for the page of one asset of a HIP-3 DEX, two segments under /market/perpdex.
const unlinked = (line) =>
  NO_ROW.reduce((text, address) => text.replaceAll(`${address}/\${`, "${"), line.replace(/\/market\/perpdex\/\$\{[^}]*\}\/\$\{/g, "${"));
// An address composed from the kind of market (`/market/${kind}`) escapes the list above; `/market/${kind}/${name}` is one market.
const COMPOSED = /`\/market\/\$\{[^}]*\}(?!\/\$\{)/;
const LINK = new RegExp(`["'\`](?:${[...new Set(olds)].map((address) => address.replace(/\//g, "\\/")).join("|")})(?:["'\`?#]|\\/\\$\\{)`);
const missed = [];
for (const file of readdirSync("src", { recursive: true }).map((name) => `src/${String(name).replaceAll("\\", "/")}`)) {
  if (!/\.tsx?$/.test(file) || DATA.includes(file) || OWN.some((folder) => file.startsWith(folder)) || !existsSync(file)) continue;
  const source = readFileSync(file, "utf8");
  const replaced = REPLACED.find((folder) => new RegExp(`from ["']@/components/${folder}["'/]`).test(source));
  if (replaced) missed.push(`${file}: imports components/${replaced}, skipped as a replaced page's own`);
  source.split("\n").forEach((line, index) => {
    const link = unlinked(line);
    // A line that reads the back names its routes, not our pages.
    if ((LINK.test(link) || COMPOSED.test(link)) && !/currentHref|hasMoved|^\s*(\*|\/\/|\/\*)|withErrorHandling|get<|raw<|wrapped<|backendUrl\(|const url = `\/market\/(perp|spot)\?/.test(line)) missed.push(`${file}:${index + 1} ${line.trim().slice(0, 110)}`);
  });
}
console.log(`${rows.length} addresses, ${Object.values(status).filter((word) => word === "v2").length} of ${Object.keys(status).length} sections public`);
if (missed.length) {
  console.error(`links that skip currentHref:\n${missed.join("\n")}`);
  process.exit(1);
}
console.log("section switch: ok");
