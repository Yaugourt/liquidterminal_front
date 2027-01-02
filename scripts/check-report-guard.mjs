// Renders the real `ReportOnly` of src/components/socle/ViewMode.tsx around a Report that throws:
// - the rest of the page stays, a short message stands in the Report's place, and the error is logged;
// - "Try again" renders the Report again, "Back to Screen" shows Screen, and coming back to Report is a fresh try;
// - on the server, where no error boundary works, the throw does not take the page either.
// Run it with `node scripts/check-report-guard.mjs`.
import assert from "node:assert/strict";
import { address, document, findButton, goTo, propsOf, require, source } from "./lib/render.mjs";

goTo("/page?view=report");

const logged = [];
console.error = (...args) => logged.push(args.map(String).join(" "));

const { act, createElement: h } = require("react");
const { createRoot } = require("react-dom/client");
const { renderToString } = require("react-dom/server");
const { ViewModeProvider, ScreenOnly, ReportOnly, setViewMode } = source("components/socle/ViewMode.tsx");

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
const click = async (label) => {
  const button = findButton(container, label);
  assert.ok(button, `no "${label}" button`);
  await act(async () => propsOf(button).onClick());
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
