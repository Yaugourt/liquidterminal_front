// Checks the switch of the rebuilt sections (src/lib/moved-pages.ts) with every section open, whatever the status file says:
// - each new address is a page of the app and is not itself an old address (no chain of redirects);
// - `currentHref` and the redirects of next.config.js send an old address to the same place, or both leave it alone;
// - our own links to an old page go through `currentHref`, so no click of ours lands on a redirect.
// No test runner in the repo: run it with `node scripts/check-section-switch.mjs` (Node 22 strips types).
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import pathToRegexp from "next/dist/compiled/path-to-regexp/index.js"; // the matcher Next gives its redirects to

// The app imports its JSON without an attribute, which Node asks for.
registerHooks({
  resolve: (specifier, context, next) => (specifier.endsWith(".json") ? { ...next(specifier, { ...context, importAttributes: { type: "json" } }), importAttributes: { type: "json" } } : next(specifier, context)),
});

const { activeMoves, currentHref } = await import(pathToFileURL(path.resolve("src/lib/moved-pages.ts")).href);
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

// The short address of each section answers: a page, or a redirect of next.config.js to its first tab.
const config = readFileSync("next.config.js", "utf8");
for (const id of Object.keys(status)) assert.ok(pages.includes(`/${id}`) || config.includes(`source: '/${id}',`), `/${id} leads nowhere`);

// 3. The links of the site and the redirects agree.
const ADDRESS = "0xdfc24b077bc1425ad1dea75bcb6f8158e10df303";
const redirected = (address) => {
  for (const row of rows) {
    const found = pathToRegexp.match(row.from, { sensitive: false })(address);
    if (found) return Object.entries(found.params).reduce((to, [name, value]) => to.replace(`:${name}`, value), row.to);
  }
  return address;
};
const samples = [...rows.map((row) => row.from.replace(/:[A-Za-z]+\(.*\)$/, ADDRESS)), "/explorer/vaults/not-an-address", "/market/builders/0x12", "/explorer", "/market/spot", "/ecosystem/project/12", "/ecosystem/publicgoods/pending", "/hype"];
for (const sample of samples) {
  assert.equal(currentHref(sample, open), redirected(sample), `${sample}: the link and the redirect differ`);
  assert.equal(currentHref(sample, closed), sample, `${sample}: moved while its section is closed`);
}
assert.equal(currentHref(`/explorer/vaults/${ADDRESS}?view=report#top`, open), `/vaults/vault?address=${ADDRESS}&view=report#top`);
assert.equal(currentHref("/explorer/validator?tab=all", open), "/validators/overview?tab=all");

// 4. Our links. The old pages keep their own: they go away with them.
const OWN = [
  "src/app/(app)/explorer/vaults", "src/app/(app)/explorer/validator", "src/app/(app)/explorer/priority-fees", "src/app/(app)/market/builders", "src/app/(app)/market/portfolio-margin", "src/app/(app)/ecosystem",
  "src/components/explorer/vault/", "src/components/explorer/validator/", "src/components/market/builders/", "src/components/ecosystem/",
];
// Where an old address is data, not a link: the registry, the badges of the old tabs, the metadata of the old pages, the
// sitemap filter; and the two lists that pass every row through `currentHref` when they are read.
const DATA = ["src/services/search/api.ts", "src/services/xp/taskRoutes.ts", "src/lib/sidebar-config.ts", "src/lib/seo.ts", "src/lib/moved-pages.ts", "src/hooks/useSidebarBadges.ts", "src/app/sitemap.ts", "src/app/llms.txt/route.ts"];
const olds = rows.map((row) => row.from.split("/:")[0]).filter((address) => address !== "/hype/overview");
const LINK = new RegExp(`["'\`](?:${[...new Set(olds)].map((address) => address.replace(/\//g, "\\/")).join("|")})(?:["'\`?#]|\\/\\$\\{)`);
const missed = [];
for (const file of readdirSync("src", { recursive: true }).map((name) => `src/${String(name).replaceAll("\\", "/")}`)) {
  if (!/\.tsx?$/.test(file) || DATA.includes(file) || OWN.some((folder) => file.startsWith(folder)) || !existsSync(file)) continue;
  readFileSync(file, "utf8").split("\n").forEach((line, index) => {
    // The page of one project moves by a lookup in its own layout: its number is not in the new address.
    if (LINK.test(line.replace("/ecosystem/project/${", "")) && !/currentHref|hasMoved|^\s*(\*|\/\/|\/\*)|withErrorHandling|get</.test(line)) missed.push(`${file}:${index + 1} ${line.trim().slice(0, 110)}`);
  });
}
console.log(`${rows.length} addresses, ${Object.values(status).filter((word) => word === "v2").length} of ${Object.keys(status).length} sections public`);
if (missed.length) {
  console.error(`links that skip currentHref:\n${missed.join("\n")}`);
  process.exit(1);
}
console.log("section switch: ok");
