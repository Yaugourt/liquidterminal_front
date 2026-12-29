/**
 * Draws the image a panel gives (1200 x 675, DS section 10) in the browser,
 * with no library: the panel's figures, drawing and legend are cloned into a
 * fixed frame, laid out at a width that makes them fill the frame, written
 * into an SVG `foreignObject` together with the page's own CSS and fonts, and
 * drawn onto a canvas.
 *
 * Why this and not a screenshot of the live panel: the image must always be
 * the desktop layout (the kit's rule), whatever the width of the phone it is
 * made on. The frame is measured in an iframe 1600 px wide and rendered by an
 * SVG of the same width, so every `@media` rule evaluates the same way in both.
 *
 * Browser only. Nothing here runs on the server.
 */

export const CAPTURE_WIDTH = 1200;
export const CAPTURE_HEIGHT = 675;
/**
 * Width of the page the image is laid out in. The image is always the desktop layout
 * (the kit's rule): the `@media` rules see a 1600 px wide screen, whatever the screen the
 * button was pressed on; the 1200 px frame is cut out of its left side.
 */
const LAYOUT_VIEWPORT = 1600;

/** Smallest text of the image must read at 14 px: 12 px text needs at least this scale. */
const MIN_SCALE = 14 / 12;
/** A table keeps at least this many data rows when the capture has to drop rows to fit. */
const MIN_TABLE_ROWS = 3;
const MAX_SCALE = 1.8;
/** Row height of a table inside the image, in laid-out px (scaled up with the content). */
const CAPTURE_ROW_HEIGHT = 20;
/** Side margins of the frame, in px: the content zone is the frame minus both. */
const FRAME_PADDING_X = 48;
/** The tallest a chart of the Charts view is drawn in the image: figures, a claim on two lines and a legend stay whole. */
const MAX_CHART_HEIGHT = 190;
/**
 * Widest a chart can be drawn in the image: the zone's width at the smallest scale. A chart is drawn at the pixel
 * width of its box, so one wider than this could never keep its 12 px text at 14 px in the image.
 */
const MAX_CHART_WIDTH = Math.floor((CAPTURE_WIDTH - 2 * FRAME_PADDING_X) / MIN_SCALE);

export interface CaptureRequest {
  /** Id of the `Panel` section element on the page. */
  panelId: string;
  title: string;
  suffix?: string;
  /** The one sentence under the title (optional, never on screen). */
  claim?: string;
  /** Foot, left: "Source: Hyperliquid, HypeDexer". */
  sourceText: string;
  /** Foot, right: "Read 21 Nov 09:43 UTC" or "Stale · read ..." or "Captured ...". */
  readText: string;
  /** Pixel ratio of the PNG: 1 gives exactly 1200 x 675. */
  pixelRatio?: number;
}

export interface CaptureResult {
  blob: Blob;
  width: number;
  height: number;
  /** How much the panel content was scaled up to fill the frame. */
  scale: number;
  /** False when even the smallest allowed scale left content cut at the bottom. */
  fits: boolean;
  /** Smallest text of the image in px (the smallest computed size times the scale). */
  minTextPx: number;
  /** Data rows of the first table in the image (0 when the panel has none). */
  tableRows: number;
  /** First cell of the first data row of that table: the proof of which view of the table was drawn. */
  firstRow: string;
}

const XHTML = "http://www.w3.org/1999/xhtml";
/** The Liquid Terminal mark: the geometry of `common/LiquidMark`, with the token colours. */
const MARK_SVG =
  '<svg viewBox="-17 63 656 656" width="36" height="36" fill="none" xmlns="http://www.w3.org/2000/svg">' +
  '<polygon points="462.14 405.28 437.5 405.28 386.14 311.63 310.14 173.05 234.15 311.63 182.79 405.28 158.15 405.28 234.15 266.7 310.14 128.13 386.14 266.7 462.14 405.28" fill="rgb(var(--text-primary))" stroke="rgb(var(--text-primary))" stroke-width="28.92" stroke-miterlimit="10"/>' +
  '<path d="m478.82,491.36c0,89.4-75.3,161.86-168.17,161.86s-168.18-72.46-168.18-161.86h26.62c0,74.76,62.98,135.35,140.65,135.35s140.63-60.59,140.63-135.35h28.44Z" fill="rgb(var(--brand))" stroke="rgb(var(--brand))" stroke-width="30.43" stroke-miterlimit="10"/>' +
  "</svg>";

const fontCache = new Map<string, Promise<string>>();
let cssCache: Promise<string> | null = null;

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function fontAsDataUrl(url: string): Promise<string> {
  let hit = fontCache.get(url);
  if (!hit) {
    hit = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`font ${r.status}`);
      return r.blob().then(toDataUrl);
    });
    fontCache.set(url, hit);
  }
  return hit;
}

/** The families the image text uses, read from the page itself (the body and a `.mono` probe). */
function usedFamilies(): Set<string> {
  const names = new Set<string>();
  const probe = document.createElement("span");
  probe.className = "mono";
  document.body.appendChild(probe);
  for (const el of [document.body, probe]) {
    for (const part of getComputedStyle(el).fontFamily.split(",")) names.add(part.trim().replace(/^["']|["']$/g, ""));
  }
  probe.remove();
  return names;
}

/**
 * The page's CSS as one string, with the fonts it uses embedded as data URIs
 * (an SVG drawn as an image may not load anything from the network). Built
 * once per page.
 */
function collectCss(): Promise<string> {
  if (cssCache) return cssCache;
  cssCache = (async () => {
    const families = usedFamilies();
    // Only the subsets the page itself loaded (latin for this site): the others are tens of kB each and never drawn.
    const norm = (text: string) => text.replace(/\s+/g, "").toUpperCase();
    const clean = (name: string) => name.trim().replace(/^["']|["']$/g, "");
    const loaded = Array.from(document.fonts).filter((f) => f.status === "loaded");
    const wanted = (family: string, range: string) => {
      const ofFamily = loaded.filter((f) => clean(f.family) === family);
      return ofFamily.length === 0 || ofFamily.some((f) => norm(f.unicodeRange) === norm(range || "U+0-10FFFF"));
    };
    const chunks: string[] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      let rules: CSSRuleList;
      try {
        rules = sheet.cssRules;
      } catch {
        continue; // a cross-origin sheet cannot be read
      }
      const base = sheet.href ?? location.href;
      for (const rule of Array.from(rules)) {
        if (rule.type === CSSRule.FONT_FACE_RULE) {
          const face = rule as CSSFontFaceRule;
          const family = face.style.getPropertyValue("font-family").trim().replace(/^["']|["']$/g, "");
          if (!families.has(family) || !wanted(family, face.style.getPropertyValue("unicode-range"))) continue;
          let text = face.cssText;
          const urls = Array.from(text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g));
          for (const match of urls) {
            if (match[1].startsWith("data:")) continue;
            const absolute = new URL(match[1], base).href;
            text = text.replace(match[0], `url("${await fontAsDataUrl(absolute)}")`);
          }
          chunks.push(text);
        } else if (rule.type !== CSSRule.IMPORT_RULE) {
          chunks.push(rule.cssText);
        }
      }
    }
    return chunks.join("\n");
  })();
  cssCache.catch(() => {
    cssCache = null;
  });
  return cssCache;
}

/**
 * Rules of the image only. The ribbon is drawn 3 + 2 (DS section 10): five cells in a row would be
 * 220 px wide each, too tight for their two lines at this size. The body and the legend give back the
 * bottom padding they have on screen: the frame has its own margins, and the 14 px floor leaves little height.
 * A heat grid (`data-capture-stretch`) is drawn at the zone's width with no sideways scroll, its bitmap stretched to
 * it, and keeps its first `--capture-rows` rows whole.
 */
const CAPTURE_CSS = `
[data-capture-frame] [data-ribbon][data-cells="5"],[data-capture-frame] [data-ribbon][data-cells="6"]{grid-template-columns:repeat(3,minmax(0,1fr))!important}
[data-capture-frame] [data-ribbon][data-cells="5"]>:nth-child(3n+1),[data-capture-frame] [data-ribbon][data-cells="6"]>:nth-child(3n+1){border-left-width:0!important}
[data-capture-frame] [data-ribbon]>*{padding:6px 22px 8px!important}
[data-capture-frame] [data-ribbon]>:first-child,[data-capture-frame] [data-ribbon][data-cells="5"]>:nth-child(3n+1),[data-capture-frame] [data-ribbon][data-cells="6"]>:nth-child(3n+1){padding-left:0!important}
[data-capture-frame] [data-ribbon][data-cells="5"]>:nth-child(n+4),[data-capture-frame] [data-ribbon][data-cells="6"]>:nth-child(n+4){border-top:1px solid rgb(var(--border-subtle))!important}
[data-capture-frame] [data-panel-body]:not([data-flush]){padding-top:8px!important;padding-bottom:0!important}
[data-capture-frame] [data-panel-legend]{padding-bottom:0!important}
[data-capture-frame] [data-capture-stretch]{overflow:visible!important}
[data-capture-frame] [data-capture-stretch]>*{min-width:0!important;width:100%!important}
[data-capture-frame] [data-capture-stretch] img{width:100%!important;height:calc(var(--rows) * var(--rh))!important}
[data-capture-frame] [data-capture-height]{height:auto!important}
[data-capture-frame] [data-capture-height]>*{position:static!important}
[data-capture-frame] [data-heat-rows]{max-height:calc(var(--capture-rows) * var(--rh));overflow:hidden}
`;

/** Inline every `<img>` of a clone (the image document cannot reach the network), dropping the ones that cannot be read. */
async function inlineImages(root: HTMLElement): Promise<void> {
  await Promise.all(
    Array.from(root.querySelectorAll("img")).map(async (img) => {
      const src = img.getAttribute("src");
      if (!src || src.startsWith("data:")) return;
      try {
        const response = await fetch(src, { mode: "cors" });
        if (!response.ok) throw new Error("image");
        img.setAttribute("src", await toDataUrl(await response.blob()));
        img.removeAttribute("srcset");
      } catch {
        img.remove();
      }
    })
  );
}

/** Cut a table down to what the image holds: the first rows of the current view, the kept columns. */
function prepareTable(table: HTMLElement): void {
  const rowsWanted = Number(table.dataset.captureRows ?? 10);
  const keep = (table.dataset.captureKeep ?? "").split(",").filter(Boolean).map(Number);
  const tracks = (table.dataset.captureTracks ?? "").split("|");
  const rows = Array.from(table.children).filter((el): el is HTMLElement => (el as HTMLElement).getAttribute("role") === "row");
  rows.forEach((row, index) => {
    if (index > rowsWanted) {
      row.remove();
      return;
    }
    if (keep.length) Array.from(row.children).forEach((cell, c) => { if (!keep.includes(c)) cell.remove(); });
  });
  if (keep.length && tracks.length) table.style.gridTemplateColumns = keep.map((c) => tracks[c]).join(" ");
  table.style.setProperty("--rh", `${CAPTURE_ROW_HEIGHT}px`);
  table.style.width = "100%";
  table.style.minWidth = "0";
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** The most frames to wait for the charts to redraw: about a second. */
const REDRAW_FRAMES = 60;

/**
 * Waits until the charts have redrawn at the size asked. The resize observer, React's render and the paint take a few
 * frames, more on a loaded page: a fixed count cut the edge of a chart in some images. Two more frames for the paint.
 */
async function redrawn(done: () => boolean): Promise<void> {
  for (let frame = 0; frame < REDRAW_FRAMES && !done(); frame++) await nextFrame();
  await nextFrame();
  await nextFrame();
}

/** The height a grown chart takes in the image: its own, within what the frame holds. */
const captureHeight = (box: HTMLElement): number => Math.min(Number(box.dataset.captureHeight), MAX_CHART_HEIGHT);

/** True when no drawing of the box is larger than `most` px (a chart made of rows has no drawing to wait for). */
const fitsIn = (box: HTMLElement, side: "width" | "height", most: number): boolean =>
  Array.from(box.querySelectorAll("svg")).every((svg) => svg.getBoundingClientRect()[side] <= most + 1);

/**
 * Brings the charts of the live panel to a size the image can hold, and runs `read` once they have redrawn (a chart
 * measures its own box): narrower when they are too wide, and at their own height when the Charts view has made them
 * grow (`data-capture-height`). The size is given back afterwards, so the screen is as it was. The dialog covers the
 * panel while this happens.
 */
async function withFittingCharts<T>(panel: HTMLElement, read: () => Promise<T>): Promise<T> {
  const wide = Array.from(panel.querySelectorAll<HTMLElement>("[data-chart]")).filter((box) => box.clientWidth > MAX_CHART_WIDTH);
  const before = wide.map((box) => box.style.maxWidth);
  const grown = Array.from(panel.querySelectorAll<HTMLElement>("[data-capture-height]"));
  const grownBefore = grown.map((box) => box.style.cssText);
  wide.forEach((box) => {
    box.style.maxWidth = `${MAX_CHART_WIDTH}px`;
  });
  try {
    grown.forEach((box) => {
      box.style.flex = "none";
      box.style.minHeight = "0";
      box.style.height = `${captureHeight(box)}px`;
    });
    await redrawn(() => wide.every((box) => fitsIn(box, "width", MAX_CHART_WIDTH)) && grown.every((box) => fitsIn(box, "height", captureHeight(box))));
    return await read();
  } finally {
    wide.forEach((box, i) => {
      box.style.maxWidth = before[i];
    });
    grown.forEach((box, i) => {
      box.style.cssText = grownBefore[i];
    });
  }
}

/** The part of a panel the image shows, cloned and cleaned. Returns null when the panel is not on the page. */
async function cloneContent(panelId: string): Promise<HTMLElement | null> {
  const panel = document.getElementById(panelId);
  if (!panel) return null;
  return withFittingCharts(panel, () => cloneParts(panel));
}

async function cloneParts(panel: HTMLElement): Promise<HTMLElement> {
  const holder = document.createElement("div");
  holder.setAttribute("data-capture-content", "");
  for (const selector of ["[data-panel-figures]", "[data-panel-body]", "[data-panel-legend]"]) {
    const part = panel.querySelector<HTMLElement>(selector);
    if (!part) continue;
    // Canvases do not clone with their pixels: take them from the live element first.
    const liveCanvases = Array.from(part.querySelectorAll("canvas"));
    const clone = part.cloneNode(true) as HTMLElement;
    Array.from(clone.querySelectorAll("canvas")).forEach((canvas, i) => {
      const img = document.createElement("img");
      try {
        img.src = liveCanvases[i].toDataURL("image/png");
      } catch {
        canvas.remove();
        return;
      }
      img.width = liveCanvases[i].clientWidth;
      img.height = liveCanvases[i].clientHeight;
      canvas.replaceWith(img);
    });
    clone.querySelectorAll("[data-capture-hide]").forEach((el) => el.remove());
    clone.querySelectorAll("[inert]").forEach((el) => el.removeAttribute("inert"));
    clone.querySelectorAll("[aria-hidden]").forEach((el) => el.removeAttribute("aria-hidden"));
    clone.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
    // The bars grow on screen; in the image they are drawn whole.
    clone.querySelectorAll(".socle-grow-x").forEach((el) => el.classList.remove("socle-grow-x"));
    clone.querySelectorAll(".socle-grow-y").forEach((el) => el.classList.remove("socle-grow-y"));
    clone.querySelectorAll<HTMLElement>('[role="table"]').forEach(prepareTable);
    clone.removeAttribute("id");
    holder.appendChild(clone);
  }
  // Figures and legend keep the panel's side padding on screen; the frame has its own margins.
  holder.querySelectorAll<HTMLElement>("[data-panel-figures],[data-panel-body],[data-panel-legend]").forEach((el) => {
    el.style.paddingLeft = "0";
    el.style.paddingRight = "0";
    el.style.setProperty("--pin", "0px");
    // The frame has its own gap under the sentence: the figures row does not add the panel's top padding.
    if (el.hasAttribute("data-panel-figures")) el.style.paddingTop = "0";
  });
  await inlineImages(holder);
  return holder;
}

const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The frame around the panel content (mark, title, sentence, foot), in inline styles so it needs no class. */
function frameHtml(req: CaptureRequest, address: string): string {
  const quiet = "color:rgb(var(--text-secondary))";
  return (
    `<div data-capture-frame style="width:${CAPTURE_WIDTH}px;height:${CAPTURE_HEIGHT}px;box-sizing:border-box;display:flex;flex-direction:column;padding:40px ${FRAME_PADDING_X}px 32px;overflow:hidden;position:relative;background:rgb(var(--bg-base));color:rgb(var(--text-primary))">` +
    `<div style="display:flex;align-items:center;gap:12px;font-size:22px;font-weight:600;line-height:36px;flex:none">${MARK_SVG}<span>Liquid Terminal</span><span style="margin-left:auto;font-size:20px;font-weight:400;${quiet}">${esc(address)}</span></div>` +
    `<div style="margin-top:28px;font-size:44px;line-height:52px;font-weight:600;letter-spacing:-0.025em;flex:none">${esc(req.title)}${req.suffix ? `<small style="font-size:28px;font-weight:400;margin-left:16px;letter-spacing:0;${quiet}">${esc(req.suffix)}</small>` : ""}</div>` +
    (req.claim ? `<div style="margin-top:8px;font-size:24px;line-height:32px;max-width:1040px;flex:none;${quiet}">${esc(req.claim)}</div>` : "") +
    `<div data-capture-body style="flex:1 1 0;min-height:0;margin-top:18px;overflow:hidden;position:relative"><div data-capture-inner style="position:absolute;left:0;top:0;transform-origin:0 0"></div></div>` +
    `<div style="display:flex;justify-content:space-between;gap:24px;flex:none;margin-top:16px;padding-top:14px;border-top:1px solid rgb(var(--border-subtle));font-size:20px;line-height:28px;${quiet}"><span>${esc(req.sourceText)}</span><span>${esc(req.readText)}</span></div>` +
    `</div>`
  );
}

/** Smallest computed font size (px) among the text of a subtree. */
function smallestText(root: HTMLElement, doc: Document): number {
  let smallest = Infinity;
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim() || !node.parentElement) continue;
    const size = parseFloat(doc.defaultView!.getComputedStyle(node.parentElement).fontSize);
    if (size < smallest) smallest = size;
  }
  return Number.isFinite(smallest) ? smallest : 0;
}

async function layOut(css: string, frame: string, content: HTMLElement): Promise<{ markup: string; scale: number; fits: boolean; minTextPx: number; tableRows: number; firstRow: string }> {
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.tabIndex = -1;
  iframe.style.cssText = `position:fixed;left:-10000px;top:0;width:${LAYOUT_VIEWPORT}px;height:${CAPTURE_HEIGHT}px;border:0;visibility:hidden;pointer-events:none`;
  const htmlClass = document.documentElement.className;
  const bodyClass = document.body.className;
  const body = getComputedStyle(document.body);
  iframe.srcdoc =
    `<!doctype html><html class="${esc(htmlClass)}"><head><meta charset="utf-8"><style>${css.replace(/<\/style/gi, "<\\/style")}</style></head>` +
    `<body class="${esc(bodyClass)}" style="margin:0;width:${LAYOUT_VIEWPORT}px;height:${CAPTURE_HEIGHT}px;overflow:hidden;font-family:${esc(body.fontFamily)}">${frame}</body></html>`;
  document.body.appendChild(iframe);
  try {
    await new Promise<void>((resolve, reject) => {
      iframe.onload = () => resolve();
      iframe.onerror = () => reject(new Error("frame"));
    });
    const doc = iframe.contentDocument!;
    const win = iframe.contentWindow!;
    const inner = doc.querySelector<HTMLElement>("[data-capture-inner]")!;
    const bodyZone = doc.querySelector<HTMLElement>("[data-capture-body]")!;
    inner.appendChild(doc.importNode(content, true));
    await doc.fonts.ready;
    const W = bodyZone.clientWidth;
    const H = bodyZone.clientHeight;
    // The largest scale (down to MIN_SCALE) at which the content is whole in the zone, and whether it is.
    const fitScale = async (): Promise<{ z: number; fits: boolean; wide: boolean }> => {
      let z = MAX_SCALE;
      let wide = false;
      for (let attempt = 0; attempt < 12; attempt++) {
        inner.style.width = `${W / z}px`;
        inner.style.transform = `scale(${z})`;
        await new Promise((r) => win.requestAnimationFrame(() => r(null)));
        const need = inner.scrollHeight * z;
        wide = inner.scrollWidth > W / z + 1;
        if (need <= H + 1 && !wide) return { z, fits: true, wide };
        if (z <= MIN_SCALE) break;
        z = Math.max(MIN_SCALE, wide ? z * 0.92 : (z * H) / need * 0.98);
      }
      return { z, fits: false, wide };
    };
    let { z, fits, wide } = await fitScale();
    // Too tall at the smallest scale: an image never cuts a row. Keep whole rows only (the last rows of the
    // longest table go first, down to MIN_TABLE_ROWS), then, as a last resort, leave the legend out.
    while (!fits && !wide) {
      const tables = Array.from(inner.querySelectorAll<HTMLElement>('[role="table"]'));
      const rowsOf = (table: HTMLElement) => Array.from(table.children).filter((el) => (el as HTMLElement).getAttribute("role") === "row");
      const longest = tables.reduce<HTMLElement | null>((best, table) => (rowsOf(table).length > (best ? rowsOf(best).length : 0) ? table : best), null);
      if (longest && rowsOf(longest).length - 1 > MIN_TABLE_ROWS) {
        rowsOf(longest).at(-1)?.remove();
      } else {
        const legend = inner.querySelector("[data-panel-legend]");
        if (!legend) break;
        legend.remove();
      }
      ({ z, fits, wide } = await fitScale());
    }
    // The scale does not change the layout box: the content is top aligned in its zone, whole.
    const minTextPx = smallestText(inner, doc) * z;
    const rows = Array.from(inner.querySelectorAll('[role="table"] [role="row"]')).slice(1);
    const firstRow = rows[0]?.querySelector('[role="cell"]')?.textContent?.trim() ?? "";
    const frameEl = doc.querySelector("[data-capture-frame]")!;
    return { markup: new XMLSerializer().serializeToString(frameEl), scale: z, fits, minTextPx, tableRows: rows.length, firstRow };
  } finally {
    iframe.remove();
  }
}

/** Draw the SVG image on a canvas and return the PNG. */
async function rasterize(markup: string, css: string, pixelRatio: number): Promise<Blob> {
  const htmlClass = document.documentElement.className;
  const bodyClass = document.body.className;
  const body = getComputedStyle(document.body);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${LAYOUT_VIEWPORT}" height="${CAPTURE_HEIGHT}" viewBox="0 0 ${LAYOUT_VIEWPORT} ${CAPTURE_HEIGHT}">` +
    `<foreignObject x="0" y="0" width="${LAYOUT_VIEWPORT}" height="${CAPTURE_HEIGHT}">` +
    `<div xmlns="${XHTML}" class="${esc(`${htmlClass} ${bodyClass}`)}" style="width:${LAYOUT_VIEWPORT}px;height:${CAPTURE_HEIGHT}px;margin:0;font-family:${esc(body.fontFamily)}">` +
    `<style><![CDATA[${css.replace(/]]>/g, "]]]]><![CDATA[>")}]]></style>${markup}</div></foreignObject></svg>`;
  const image = new Image();
  image.decoding = "sync";
  const loaded = new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("The image could not be drawn"));
  });
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await loaded;
  const canvas = document.createElement("canvas");
  canvas.width = CAPTURE_WIDTH * pixelRatio;
  canvas.height = CAPTURE_HEIGHT * pixelRatio;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No canvas");
  context.scale(pixelRatio, pixelRatio);
  context.drawImage(image, 0, 0, CAPTURE_WIDTH, CAPTURE_HEIGHT, 0, 0, CAPTURE_WIDTH, CAPTURE_HEIGHT);
  return new Promise<Blob>((resolve, reject) => {
    // A canvas the browser tainted throws here (Safari with foreignObject): the caller falls back.
    try {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The image is empty"))), "image/png");
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Makes the PNG of a panel: 1200 x 675 at pixel ratio 1.
 * Throws when the panel is not on the page or the browser cannot draw it.
 */
export async function renderPanelCapture(req: CaptureRequest): Promise<CaptureResult> {
  const content = await cloneContent(req.panelId);
  if (!content) throw new Error("The panel is not on the page");
  const css = `${await collectCss()}\n${CAPTURE_CSS}`;
  const address = `liquidterminal.xyz${location.pathname}`;
  const laid = await layOut(css, frameHtml(req, address), content);
  const pixelRatio = req.pixelRatio ?? 1;
  const blob = await rasterize(laid.markup, css, pixelRatio);
  return { blob, width: CAPTURE_WIDTH * pixelRatio, height: CAPTURE_HEIGHT * pixelRatio, scale: laid.scale, fits: laid.fits, minTextPx: laid.minTextPx, tableRows: laid.tableRows, firstRow: laid.firstRow };
}
