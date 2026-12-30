// Renders a real `Panel` fed by the real `useDataFetching`, under the `ViewModeProvider` of a rebuilt page, with a read that
// answers when the check says so and a clock the check moves:
// - 15 s without an answer: the panel fails with its Retry and says the read is still being tried, until its last try is
//   over; a panel beside it whose own read is over does not say so; the answer that comes after replaces the message;
// - Retry and another question each start a fresh 15 s; an answer in time never shows the message;
// - a read that is put away (`enabled: false`) does not count, and figures on screen are never taken away by a slow refresh;
// - a page without the provider (not rebuilt yet) has no limit.
// Run it with `node scripts/check-loading-limit.mjs`.
import assert from "node:assert/strict";
import { mock } from "node:test";
import { document, findButton, propsOf, require, source } from "./lib/render.mjs";

mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"] });
// `useDataFetching` loads the HTTP client, which wants its settings; no request is made here.
process.env.NEXT_PUBLIC_API ??= "http://127.0.0.1:1";
process.env.NEXT_PUBLIC_PRIVY_AUDIENCE ??= "check";
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });

const { act, createElement: h } = require("react");
const { createRoot } = require("react-dom/client");
const { ViewModeProvider } = source("components/socle/ViewMode.tsx");
const { Panel } = source("components/socle/Panel.tsx");
const { LOADING_LIMIT_MS } = source("components/socle/panel-state.ts");
const { useDataFetching } = source("hooks/useDataFetching.ts");
const { useRetryAll } = source("hooks/loadingLimit.ts");
assert.equal(LOADING_LIMIT_MS, 15_000);

/** The reads asked, in order, each answered by hand. */
let asked = [];
const read = (question) => new Promise((resolve, reject) => asked.push({ question, answer: () => resolve(`figures of ${question}`), fail: () => reject(new Error("503")) }));

function Subject({ question, enabled = true, refreshInterval = 0 }) {
  const { data, error, isLoading, refetch } = useDataFetching({ fetchFn: () => read(question), dependencies: [question], enabled, refreshInterval });
  const status = data ? "ready" : error && !isLoading ? "error" : "loading";
  return h(Panel, { id: "p", title: "Subject", source: "demo", readAt: null, status, onRetry: refetch, capture: false }, data && h("p", null, data));
}

async function check(name, run, page = (props) => h(ViewModeProvider, { initial: "screen" }, h(Subject, props))) {
  asked = [];
  const container = document.createElement("div");
  const root = createRoot(container);
  const text = () => container.textContent;
  const state = () => (text().includes("Could not load") ? "failed" : text().includes("Loading") ? "loading" : "ready");
  await run({
    show: (props) => act(async () => root.render(page(props))),
    wait: (ms) => act(async () => mock.timers.tick(ms)),
    then: (what) => act(async () => what()),
    retry: () => act(async () => void propsOf(findButton(container, "Retry")).onClick()),
    is: (expected, why) => assert.equal(state(), expected, `${name}: ${why}`),
    silent: (words, why) => assert.ok(!text().includes(words), `${name}: ${why}`),
    says: (words, why) => assert.ok(text().includes(words), `${name}: ${why}`),
  });
  await act(async () => root.unmount());
}

await check("no answer", async ({ show, wait, then, is, says }) => {
  await show({ question: "a" });
  await wait(14_999);
  is("loading", "just before the limit");
  await wait(1);
  is("failed", "at the limit");
  says("Still trying", "and says it goes on");
  assert.equal(asked.length, 1, "the limit asks for nothing more");
  await wait(20_000);
  is("failed", "it stays so");
  await then(asked[0].answer);
  is("ready", "a late answer is shown");
  says("figures of a", "with its figures");
});

await check("in time", async ({ show, wait, then, is }) => {
  await show({ question: "a" });
  await wait(9_000);
  await then(asked[0].answer);
  await wait(60_000);
  is("ready", "the limit is gone with the answer");
});

await check("retry", async ({ show, wait, then, retry, is }) => {
  await show({ question: "a" });
  await wait(15_000);
  await retry();
  is("loading", "Retry waits again");
  assert.equal(asked.length, 2, "Retry asks again");
  await wait(14_999);
  is("loading", "for a whole limit");
  await wait(1);
  is("failed", "then fails again");
  await then(asked[1].answer);
  is("ready", "the answer of the second ask is shown");
});

await check("reads that fail one after the other", async ({ show, wait, then, is }) => {
  await show({ question: "a" });
  await wait(6_000);
  await then(asked[0].fail);
  await wait(1_000);
  assert.equal(asked.length, 2, "asked again by itself after a failure");
  is("loading", "a retry under way is still a wait");
  await wait(8_000);
  is("failed", "the retries share one limit");
  await then(asked[1].answer);
  is("ready", "and the retry's answer is shown");
});

await check("every try failed", async ({ show, wait, then, is, says, silent }) => {
  await show({ question: "a" });
  await wait(15_000);
  says("Still trying", "while a try is under way");
  for (let tries = 0; tries < 4; tries++) {
    await then(asked[tries].fail);
    await wait(8_000);
  }
  assert.equal(asked.length, 4, "the first try and three more");
  is("failed", "the failure stays");
  silent("Still trying", "nothing is being tried any more");
});

/** Two panels with a read each (the second gives up after one try), and a third one that needs both. */
function Neighbours() {
  const slow = useDataFetching({ fetchFn: () => read("slow"), dependencies: [], refreshInterval: 0 });
  const over = useDataFetching({ fetchFn: () => read("over"), dependencies: [], refreshInterval: 0, maxRetries: 0 });
  const both = useRetryAll(slow.refetch, over.refetch);
  const panel = (id, retry) => h("li", { key: id }, h(Panel, { id, title: id, source: "demo", readAt: null, status: "error", onRetry: retry, capture: false }));
  return [panel("slow", slow.refetch), panel("over", over.refetch), panel("both", both)];
}
{
  asked = [];
  const container = document.createElement("div");
  const root = createRoot(container);
  await act(async () => root.render(h(ViewModeProvider, { initial: "screen" }, h(Neighbours))));
  await act(async () => asked[1].fail());
  await act(async () => mock.timers.tick(15_000));
  const saysSo = () => ["slow", "over", "both"].filter((_, at) => container.childNodes[at].textContent.includes("Still trying"));
  assert.deepEqual(saysSo(), ["slow", "both"], "two panels: only those whose read is still being asked say so");
  await act(async () => asked[0].answer());
  assert.deepEqual(saysSo(), [], "and none once it has answered");
  await act(async () => root.unmount());
}

await check("another question", async ({ show, wait, then, is, says }) => {
  await show({ question: "a" });
  await wait(14_000);
  await show({ question: "b" });
  await wait(14_000);
  is("loading", "a new question has a limit of its own");
  await wait(1_000);
  is("failed", "of 15 s too");
  await show({ question: "c" });
  is("loading", "a question asked after a failure is waited for");
  await then(asked[2].answer);
  says("figures of c", "and answered");
});

await check("put away", async ({ show, wait, then, is }) => {
  await show({ question: "a", enabled: false });
  await wait(60_000);
  is("loading", "nothing was asked: nothing failed");
  assert.equal(asked.length, 0);
  await show({ question: "a" });
  await wait(10_000);
  await show({ question: "a", enabled: false });
  await wait(60_000);
  is("loading", "a read dropped half way does not fail");
  await show({ question: "a" });
  await wait(14_999);
  is("loading", "back on screen, a whole limit");
  await then(asked[1].answer);
  is("ready", "and its answer");
});

await check("slow refresh", async ({ show, wait, then, is }) => {
  await show({ question: "a", refreshInterval: 60_000 });
  await then(asked[0].answer);
  await wait(60_000);
  assert.equal(asked.length, 2, "the poll asked");
  await wait(40_000);
  is("ready", "the figures stay while a refresh is slow");
});

await check(
  "not rebuilt",
  async ({ show, wait, is }) => {
    await show({ question: "a" });
    await wait(60_000);
    is("loading", "no limit without the provider");
  },
  (props) => h(Subject, props)
);

console.log("loading limit: ok");
