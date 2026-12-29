// What a check of a section's charts needs: the models of the site, compiled on the fly, and the recorded answers.
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = pathToFileURL(path.resolve("src") + path.sep).href;
register(
  "data:text/javascript," +
    encodeURIComponent(`
  import { existsSync, readFileSync } from "node:fs";
  import { fileURLToPath } from "node:url";
  import ts from ${JSON.stringify(import.meta.resolve("typescript"))};
  export async function resolve(specifier, context, next) {
    const base = specifier.startsWith("@/") ? ${JSON.stringify(root)} + specifier.slice(2) : specifier.startsWith(".") && context.parentURL?.startsWith("file:") ? new URL(specifier, context.parentURL).href : null;
    if (base) for (const ext of [".ts", ".tsx", "/index.ts"]) if (existsSync(fileURLToPath(base + ext))) return next(base + ext, context);
    return next(specifier, context);
  }
  export async function load(url, context, next) {
    if (!/\\.tsx?$/.test(url)) return next(url, context);
    const { outputText } = ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), { fileName: fileURLToPath(url), compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
    return { format: "module", source: outputText, shortCircuit: true };
  }`)
);

/** A module of the site: `await load("src/components/sections/perpetuals/markets/model.ts")`. Keep a chart's computation in a file that imports no HTTP layer. */
export const load = (file) => import(pathToFileURL(path.resolve(file)).href);

/** The `data` of a recorded answer: `answer("perps/funding-response-2026-12-08.json")`. */
export function answer(file) {
  const recorded = JSON.parse(readFileSync(path.resolve("scripts/fixtures", file), "utf8"));
  const body = recorded.response?.body ?? recorded.body ?? recorded;
  return body.data ?? body;
}
