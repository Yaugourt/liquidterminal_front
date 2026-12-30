// Lets a check render the real components of src/ in plain Node: it compiles them as they are required and gives React the
// few DOM calls it makes. No test runner and no DOM library in the repo.
import { existsSync, readFileSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

// Node does not read TSX: the sources are compiled as they are required, with `@/` and extensionless imports.
export const SRC = path.resolve("src");
registerHooks({
  resolve(specifier, context, next) {
    const from = context.parentURL?.startsWith("file:") ? fileURLToPath(context.parentURL) : "";
    const base = specifier.startsWith("@/") ? path.join(SRC, specifier.slice(2)) : specifier.startsWith(".") && from.startsWith(SRC) ? path.resolve(path.dirname(from), specifier) : null;
    const file = base && [".tsx", ".ts", "/index.tsx", "/index.ts"].map((end) => base + end).find((candidate) => existsSync(candidate));
    return file ? { url: pathToFileURL(file).href, shortCircuit: true } : next(specifier, context);
  },
  load(url, context, next) {
    if (!url.startsWith(pathToFileURL(SRC).href) || !/\.tsx?$/.test(url)) return next(url, context);
    const { outputText } = ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), { fileName: fileURLToPath(url), compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true } });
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
export const document = Object.assign(new FakeNode(9, "#document"), { createElement: (name) => new FakeNode(1, name.toUpperCase()), createElementNS: (_, name) => new FakeNode(1, name), createTextNode: (text) => new FakeNode(3, "#text", text) });
document.documentElement = document.createElement("html");
document.head = document.createElement("head");
const events = new EventTarget();
export let address = new URL("http://localhost/page");
export const goTo = (url) => (address = new URL(url, address));
Object.assign(globalThis, {
  window: globalThis,
  document,
  HTMLIFrameElement: class {},
  IS_REACT_ACT_ENVIRONMENT: true,
  location: { get href() { return address.href; }, get search() { return address.search; } },
  history: { pushState: (_state, _title, url) => { goTo(url); } },
  addEventListener: events.addEventListener.bind(events),
  removeEventListener: events.removeEventListener.bind(events),
  dispatchEvent: events.dispatchEvent.bind(events),
});

/** `require`, to load React and the sources of src/ (by their path from it) once the DOM above is in place. */
export const require = createRequire(import.meta.url);
export const source = (file) => require(path.join(SRC, file));

/** The first button of a tree that says `label`. */
export const findButton = (node, label) => (node.nodeName === "BUTTON" && node.textContent.trim() === label ? node : node.childNodes.map((child) => findButton(child, label)).find(Boolean));
/** The props React gave a node: its handlers, called straight. */
export const propsOf = (node) => node[Object.keys(node).find((key) => key.startsWith("__reactProps$"))];
