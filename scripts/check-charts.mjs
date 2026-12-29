// Runs every scripts/charts/*.check.mjs: what a section's charts compute, on recorded answers. Each expected figure is
// worked out there from the raw recording, another way than the model does. One file a page, so two branches never
// write in the same one. `node scripts/check-charts.mjs [part of a file name]`.
import { readdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const wanted = process.argv[2] ?? "";
const files = readdirSync("scripts/charts").filter((file) => file.endsWith(".check.mjs") && file.includes(wanted)).sort();
for (const file of files) {
  await import(pathToFileURL(path.resolve("scripts/charts", file)).href);
  console.log(`ok ${file}`);
}
console.log(files.length === 0 ? "no chart check yet" : `${files.length} chart checks passed`);
