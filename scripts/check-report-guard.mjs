// Renders the real `ReportOnly` of src/components/socle/ViewMode.tsx around a Report that throws:
// - the rest of the page stays, a short message stands in the Report's place, and the error is logged;
// - "Try again" renders the Report again, "Back to Screen" shows Screen, and coming back to Report is a fresh try;
// - on the server, where no error boundary works, the throw does not take the page either.
// No test runner and no DOM library in the repo: the few DOM calls React makes are written here.
// Run it with `node scripts/check-report-guard.mjs`.
import { existsSync, readFileSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import ts from "typescript";

// Node does not read TSX: the sources are compiled as they are required, with `@/` and extensionless imports.
const SRC = path.resolve("src");
registerHooks({
  resolve(specifier, context, next) {
    const from = context.parentURL?.startsWith("file:") ? fileURLToPath(context.parentURL) : "";
    const base = specifier.startsWith("@/") ? path.join(SRC, specifier.slice(2)) : specifier.startsWith(".") && from.startsWith(SRC) ? path.resolve(path.dirname(from), specifier) : null;
    const file = base && [".tsx", ".ts", "/index.tsx", "/index.ts"].map((end) => base + end).find((candidate) => existsSync(candidate));
    return file ? { url: pathToFileURL(file).href, shortCircuit: true } : next(specifier, context);
  },
  load(url, context, next) {
    if (!url.startsWith(pathToFileURL(SRC).href) || !/\.tsx?$/.test(url)) return next(url, context);
    const { outputText } = ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true } });
    return { format: "commonjs", source: outputText, shortCircuit: true };
  },
});

// The DOM React needs to mount, update and unmount a tree.
class FakeNode {
  childNodes = [];
  parentNode = null;
  style = {};
  constructor(nodeType, nodeName, text = "") {
    Object.assign(this, { nodeType, nodeName, tagName: nodeName, nodeValue: text, namespaceURI: "http://www.w3.org/1999/xhtml" });
  }
  get ownerDocument() { return document; }
  get textContent() { return this.nodeType === 3 ? this.nodeValue : this.childNodes.map((child) => child.textContent).join(" "); }
  set textContent(text) {
    if (this.nodeType === 3) this.nodeValue = text;
    else this.childNodes = text === "" ? [] : [Object.assign(new FakeNode(3, "#text", String(text)), { parentNode: this })];
  }
  appendChild(child) { return this.insertBefore(child, null); }
  insertBefore(child, before) {
    child.parentNode?.removeChild(child);
    child.parentNode = this;
    this.childNodes.splice(before ? this.childNodes.indexOf(before) : this.childNodes.length, 0, child);
    return child;
  }
  removeChild(child) {
    this.childNodes.splice(this.childNodes.indexOf(child), 1);
    child.parentNode = null;
    return child;
  }
  setAttribute() {}
  removeAttribute() {}
  addEventListener() {}
  removeEventListener() {}
}
const document = Object.assign(new FakeNode(9, "#document"), { createElement: (name) => new FakeNode(1, name.toUpperCase()), createElementNS: (_, name) => new FakeNode(1, name), createTextNode: (text) => new FakeNode(3, "#text", text) });
document.documentElement = document.createElement("html");
const events = new EventTarget();
let address = new URL("http://localhost/page?view=report");
Object.assign(globalThis, {
  window: globalThis,
  document,
  HTMLIFrameElement: class {},
  IS_REACT_ACT_ENVIRONMENT: true,
  location: { get href() { return address.href; }, get search() { return address.search; } },
  history: { pushState: (_state, _title, url) => { address = new URL(url, address); } },
  addEventListener: events.addEventListener.bind(events),
  removeEventListener: events.removeEventListener.bind(events),
  dispatchEvent: events.dispatchEvent.bind(events),
});

const logged = [];
console.error = (...args) => logged.push(args.map(String).join(" "));

const require = createRequire(import.meta.url);
const { act, createElement: h } = require("react");
const { createRoot } = require("react-dom/client");
const { renderToString } = require("react-dom/server");
const { ViewModeProvider, ScreenOnly, ReportOnly, setViewMode } = require(path.join(SRC, "components/socle/ViewMode.tsx"));

let broken = true;
function Report() {
  if (broken) throw new Error("the Report broke");
  return h("p", null, "the report");
}
const page = () =>
  h(ViewModeProvider, { initial: "report" }, h("h1", null, "the header"), h(ScreenOnly, null, h("p", null, "the screen")), h(ReportOnly, null, h(Report)));

const container = document.createElement("div");
const shown = (...texts) => texts.every((text) => container.textContent.includes(text));
const MESSAGE = "This Report could not be shown";
const find = (node, label) => (node.nodeName === "BUTTON" && node.textContent === label ? node : node.childNodes.map((child) => find(child, label)).find(Boolean));
const click = async (label) => {
  const button = find(container, label);
  assert.ok(button, `no "${label}" button`);
  const props = button[Object.keys(button).find((key) => key.startsWith("__reactProps$"))];
  await act(async () => props.onClick());
};

const root = createRoot(container);
await act(async () => root.render(page()));
assert.ok(shown("the header", MESSAGE), "a Report that throws must leave the page and a message");
assert.ok(!shown("the report"));
assert.ok(logged.some((line) => line.includes("the Report broke")), "the error must be logged");

await click("Try again");
assert.ok(shown(MESSAGE), "still broken: the message stays");

broken = false;
await click("Try again");
assert.ok(shown("the report") && !shown(MESSAGE), "Try again renders the Report again");

broken = true;
await act(async () => root.render(page()));
await click("Back to Screen");
assert.ok(shown("the header", "the screen") && !shown(MESSAGE), "Back to Screen shows Screen");
assert.equal(address.search, "", "and leaves no trace in the address");

broken = false;
await act(async () => setViewMode("report"));
assert.ok(shown("the report") && !shown(MESSAGE), "coming back to Report is a fresh try");
await act(async () => root.unmount());

broken = true;
let html = "";
assert.doesNotThrow(() => (html = renderToString(page())), "a throw on the server must not take the page");
assert.ok(html.includes("the header"));

console.log("report guard: ok");
