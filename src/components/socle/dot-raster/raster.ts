import { PHOTO_RAMP } from "./photo-ramp";
import type { PhotoCells } from "./types";

/**
 * The dotted photograph of the section header: a photograph that condenses
 * into its own dots. Port of the family raster used by the validated mockup,
 * reduced to the options the header band uses.
 *
 * Law: a fixed grid, round dots, no jitter, no random. The grid is the page's
 * own: its origin sits on the title's top-left corner, its pitch divides the
 * 4 px unit. The photograph is placed on that grid at an exact scale, so one
 * cell covers exactly `block` x `block` source pixels, and the cell knows its
 * true tone from `PhotoCells`. A field `t` runs across the box (0 = photograph,
 * 1 = plain ground), bent by the photograph's own large shapes. Along `t` each
 * cell's square of photograph contracts: it flattens to its mean colour, its
 * corners round until it is a circle, and the circle shrinks to a dot. Only
 * cells that belong to a readable shape keep a dot.
 */

/** Rectangle in box pixels: [left, top, right, bottom]. */
export type Rect = readonly [number, number, number, number];
type Pair = readonly [number, number];

export interface RasterOptions {
  /** Grid pitch in pixels. */
  pitch: number;
  /** A grid point, in box pixels (the title's top-left corner). */
  origin: Pair;
  /** Wished top-left of the photograph in box pixels, snapped to the grid. */
  place: Pair;
  /** Field axis in box fractions: t = 0 at `a`, t = 1 at `b`. */
  a: Pair;
  b: Pair;
  /** How far the photograph's large shapes bend the field, and their scale in cells. */
  bend: number;
  blur: number;
  /** The condensation range of the field: a cell goes from photograph to round dot. */
  c: Pair;
  /** Sub-ranges of the condensation (0 to 1): photo to mean colour, side from the full cell to the dot. */
  flat: Pair;
  gap: Pair;
  /** Dot radius at the end of the condensation, in pitches. */
  r: number;
  /** 0 to 1: how much the radius follows tone. */
  size: number;
  /** Radii are rounded up to this many sizes. */
  quant: number;
  /** The dots let go over this range: shrink and dim. */
  d: Pair;
  /** Extra field distance that bright shapes hold on. */
  hold: number;
  /** Radius exponent while letting go. */
  shrink: number;
  /** Dimming along the ramp while letting go. */
  dim: number;
  /** Smallest radius kept, in pitches. */
  rMin: number;
  /** 0 to 1: how far a dot's colour climbs the ramp to keep its cell's light. */
  lift: number;
  /** Highest ramp position (0 to 1) a dot may take. */
  top: number;
  /** Tile edges on whole device pixels, dot diameters in whole device pixels. */
  snap: boolean;
  /** Text boxes kept clear of dots, with the clearance and how far they push the handover. */
  guard: readonly Rect[];
  guardPad: number;
  guardT: number;
  guardT2: number;
  /** Which cells may keep a dot (ramp positions 0 to 1). */
  mask: { lo: number; hi: number; close: boolean; open: "cross" | "square"; min: number };
  /** A dot needs this many dotted neighbours, and a group this many dots. */
  iso: number;
  isoMin: number;
  /** Soft edge, in pixels, where an edge of the photograph is in frame. */
  feather: number;
  /** True: once, the photograph condenses cell by cell. */
  settle: boolean;
}

/** The look of the validated mockup (every value as validated; the framing is set by the caller). */
export const RASTER_LOOK = {
  bend: 0.9, blur: 5, c: [0, 0.45], flat: [0.35, 0.8], gap: [0, 0.7], r: 0.38, size: 0.5, quant: 4,
  d: [0.5, 1.0], hold: 0.25, shrink: 0.6, dim: 0.5, rMin: 0.18, lift: 0.25, top: 0.92, snap: true,
  guardPad: 48, guardT: 0.7, guardT2: 110,
  mask: { lo: 0.42, hi: 0.56, close: true, open: "cross", min: 12 },
  iso: 2, isoMin: 10, feather: 60,
} as const satisfies Partial<RasterOptions>;

/** Handle on a drawn raster: stops the settle animation. */
export interface RasterHandle {
  cancel(): void;
}

const RAMP_LENGTH = PHOTO_RAMP.length;
/** Linear luminance of each ramp step, 0 to 1. */
const RY = Float64Array.from(PHOTO_RAMP, (step) => step[3] / 1e5);
const RGB = PHOTO_RAMP.map((step) => `${step[0]},${step[1]},${step[2]}`);
/** Luminance of the ground (ramp step 0). */
const YG = RY[0];

/** Ramp step (fractional, 0 to RAMP_LENGTH - 1) whose luminance is y. */
function stepOf(y: number): number {
  if (y <= RY[0]) return 0;
  if (y >= RY[RAMP_LENGTH - 1]) return RAMP_LENGTH - 1;
  let lo = 0;
  let hi = RAMP_LENGTH - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (RY[mid] <= y) lo = mid;
    else hi = mid;
  }
  return lo + (y - RY[lo]) / Math.max(1e-9, RY[hi] - RY[lo]);
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Decodes a photograph's tone grid. */
function decodeCells(cells: PhotoCells): Uint8Array {
  const binary = atob(cells.data);
  const tones = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) tones[i] = binary.charCodeAt(i);
  return tones;
}

/** Three box-blur passes of radius `rad` (in cells), horizontal then vertical. */
function blur(src: Float32Array, cols: number, rows: number, rad: number): Float32Array {
  const a = Float32Array.from(src);
  if (rad < 1) return a;
  const b = new Float32Array(a.length);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        let sum = 0;
        let n = 0;
        for (let k = -rad; k <= rad; k++) {
          const xx = x + k;
          if (xx < 0 || xx >= cols) continue;
          sum += a[y * cols + xx];
          n++;
        }
        b[y * cols + x] = sum / n;
      }
    }
    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows; y++) {
        let sum = 0;
        let n = 0;
        for (let k = -rad; k <= rad; k++) {
          const yy = y + k;
          if (yy < 0 || yy >= rows) continue;
          sum += b[yy * cols + x];
          n++;
        }
        a[y * cols + x] = sum / n;
      }
    }
  }
  return a;
}

type Neighbours = ReadonlyArray<Pair>;
const N8: Neighbours = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
const N4: Neighbours = [[0, -1], [-1, 0], [1, 0], [0, 1]];

function erode(mask: Uint8Array, cols: number, rows: number, neighbours: Neighbours): Uint8Array {
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const k = y * cols + x;
      if (!mask[k]) continue;
      let keep = 1;
      for (let n = 0; n < neighbours.length && keep; n++) {
        const xx = x + neighbours[n][0];
        const yy = y + neighbours[n][1];
        if (xx < 0 || yy < 0 || xx >= cols || yy >= rows || !mask[yy * cols + xx]) keep = 0;
      }
      out[k] = keep;
    }
  }
  return out;
}

function dilate(mask: Uint8Array, cols: number, rows: number, neighbours: Neighbours): Uint8Array {
  const out = Uint8Array.from(mask);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!mask[y * cols + x]) continue;
      for (const [dx, dy] of neighbours) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < cols && yy < rows) out[yy * cols + xx] = 1;
      }
    }
  }
  return out;
}

/** Connected components (8 neighbours): drops those under `min` cells unless they touch a cell flagged in `keep`. */
function sieve(mask: Uint8Array, cols: number, rows: number, min: number, keep?: Uint8Array): Uint8Array {
  const label = new Int32Array(mask.length).fill(-1);
  const out = Uint8Array.from(mask);
  const stack: number[] = [];
  for (let seed = 0; seed < mask.length; seed++) {
    if (!mask[seed] || label[seed] >= 0) continue;
    const component: number[] = [];
    let anchored = false;
    stack.push(seed);
    label[seed] = seed;
    while (stack.length) {
      const k = stack.pop() as number;
      component.push(k);
      if (keep && keep[k]) anchored = true;
      const x = k % cols;
      const y = (k - x) / cols;
      for (const [dx, dy] of N8) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= cols || yy >= rows) continue;
        const kk = yy * cols + xx;
        if (mask[kk] && label[kk] < 0) {
          label[kk] = seed;
          stack.push(kk);
        }
      }
    }
    if (!anchored && component.length < min) for (const k of component) out[k] = 0;
  }
  return out;
}

/**
 * Hysteresis: strong cells seed, weak cells join when connected; then close
 * pinholes, open away one-cell filaments, drop small islands.
 */
function cleanMask(tones: Float32Array, cols: number, rows: number, options: RasterOptions["mask"]): Uint8Array {
  const weak = new Uint8Array(tones.length);
  let mask: Uint8Array = new Uint8Array(tones.length);
  const stack: number[] = [];
  for (let k = 0; k < tones.length; k++) {
    weak[k] = tones[k] >= options.lo ? 1 : 0;
    if (tones[k] >= options.hi) {
      mask[k] = 1;
      stack.push(k);
    }
  }
  while (stack.length) {
    const c = stack.pop() as number;
    const x = c % cols;
    const y = (c - x) / cols;
    for (const [dx, dy] of N8) {
      const xx = x + dx;
      const yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= cols || yy >= rows) continue;
      const kk = yy * cols + xx;
      if (weak[kk] && !mask[kk]) {
        mask[kk] = 1;
        stack.push(kk);
      }
    }
  }
  if (options.close) mask = erode(dilate(mask, cols, rows, N4), cols, rows, N4);
  const opening = options.open === "square" ? N8 : N4;
  mask = dilate(erode(mask, cols, rows, opening), cols, rows, opening);
  return sieve(mask, cols, rows, options.min);
}

/** 0 inside any rectangle, 1 beyond `pad` px from all of them, smooth between. */
function clearance(rects: readonly Rect[], x: number, y: number, pad: number): number {
  let g = 1;
  for (const q of rects) {
    const dx = Math.max(q[0] - x, 0, x - q[2]);
    const dy = Math.max(q[1] - y, 0, y - q[3]);
    g = Math.min(g, smoothstep(0, pad, Math.hypot(dx, dy)));
  }
  return g;
}

interface Layout {
  /** Grid origin (top-left of the first cell), box pixels. */
  x0: number;
  y0: number;
  cols: number;
  rows: number;
  /** Photograph position and size on the grid, box pixels. */
  px: number;
  py: number;
  pw: number;
  ph: number;
  /** Photograph position in cells, relative to the grid origin. */
  nx: number;
  ny: number;
}

/** Where the grid and the photograph sit in a box. */
function layout(width: number, height: number, o: RasterOptions, cells: PhotoCells): Layout {
  const p = o.pitch;
  const x0 = mod(o.origin[0], p) - p;
  const y0 = mod(o.origin[1], p) - p;
  const cols = Math.ceil((width - x0) / p);
  const rows = Math.ceil((height - y0) / p);
  const nx = Math.round((o.place[0] - x0) / p);
  const ny = Math.round((o.place[1] - y0) / p);
  return { x0, y0, cols, rows, nx, ny, px: x0 + nx * p, py: y0 + ny * p, pw: cells.cols * p, ph: cells.rows * p };
}

/** One cell of the grid, with everything its drawing depends on. */
interface Cell {
  x: number;
  y: number;
  /** Index in the grid. */
  k: number;
  /** Linear luminance. */
  Y: number;
  /** Ramp position, 0 to 1. */
  P: number;
  /** Field value at the cell. */
  T: number;
  /** 1 when the mask lets the cell keep a dot. */
  m: number;
  /** Clearance from the text, 0 to 1. */
  g: number;
  /** Veil over the photograph, 0 to 1. */
  sc: number;
  /** Extra field distance for bright shapes. */
  hold: number;
}

/** What a cell looks like at a field value. */
interface CellState {
  side: number;
  corner: number;
  flat: number;
  u: number;
  y: number;
}

/**
 * Draws the dotted photograph into `canvas`, over `img`, for the box `box`
 * (its client size is the drawing size). Returns null when the photograph is
 * not ready to be read.
 */
export function condense(
  box: HTMLElement,
  img: HTMLImageElement,
  canvas: HTMLCanvasElement,
  photo: PhotoCells,
  o: RasterOptions
): RasterHandle | null {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const tones = decodeCells(photo);
  const W = Math.round(box.clientWidth);
  const H = Math.round(box.clientHeight);
  const G = layout(W, H, o, photo);
  const p = o.pitch;
  const C = G.cols;
  const R = G.rows;
  const N = C * R;
  const lo = o.mask.lo;

  /* The veil: a feather where an edge of the photograph is in frame. */
  const veilAt = (x: number, y: number): number => {
    const inX = Math.min(G.px > 0 ? x - G.px : 1e9, G.px + G.pw < W ? G.px + G.pw - x : 1e9);
    const inY = Math.min(G.py > 0 ? y - G.py : 1e9, G.py + G.ph < H ? G.py + G.ph - y : 1e9);
    return 1 - smoothstep(0, o.feather, Math.min(inX, inY));
  };

  /* Fine grid: tone (linear luminance, ramp position), ground outside the photo. */
  const Yc = new Float32Array(N);
  const P = new Float32Array(N);
  for (let j = 0; j < R; j++) {
    for (let i = 0; i < C; i++) {
      const bi = i - G.nx;
      const bj = j - G.ny;
      const q = bi >= 0 && bj >= 0 && bi < photo.cols && bj < photo.rows ? tones[bj * photo.cols + bi] : 0;
      Yc[j * C + i] = RY[q];
      P[j * C + i] = q / (RAMP_LENGTH - 1);
    }
  }
  const Lb = blur(P, C, R, Math.round(o.blur));
  let mean = 0;
  for (let k = 0; k < N; k++) mean += Lb[k];
  mean /= N;
  const M = cleanMask(P, C, R, o.mask);

  const ax = o.a[0] * W;
  const ay = o.a[1] * H;
  const dx = o.b[0] * W - ax;
  const dy = o.b[1] * H - ay;
  const d2 = Math.max(1, dx * dx + dy * dy);
  const cellsList: Cell[] = [];
  for (let j = 0; j < R; j++) {
    for (let i = 0; i < C; i++) {
      const k = j * C + i;
      const cx = G.x0 + (i + 0.5) * p;
      const cy = G.y0 + (j + 0.5) * p;
      const tl = ((cx - ax) * dx + (cy - ay) * dy) / d2;
      const g = o.guard.length ? clearance(o.guard, cx, cy, o.guardPad) : 1;
      /* Text pushes the handover on: near a line the photograph has already let go. */
      const pushed = o.guard.length ? clearance(o.guard, cx, cy, o.guardT2) : 1;
      cellsList.push({
        x: G.x0 + i * p,
        y: G.y0 + j * p,
        k,
        Y: Yc[k],
        P: stepOf(Yc[k]) / (RAMP_LENGTH - 1),
        T: tl - o.bend * (Lb[k] - mean) + o.guardT * (1 - pushed),
        m: M[k],
        g,
        sc: veilAt(cx, cy),
        hold: o.hold * smoothstep(lo || 0.4, 0.85, Lb[k]),
      });
    }
  }

  const [c0, c1] = o.c;
  const kill = new Uint8Array(N);
  const top = RY[Math.round(o.top * (RAMP_LENGTH - 1))];

  /** The state of a cell at field value t: side, corner, flatness, tone. */
  function state(c: Cell, t: number, out: CellState): CellState {
    const pres = c.m * c.g * (kill[c.k] ? 0 : 1);
    let ratio = 1 - o.size + o.size * Math.sqrt(smoothstep(lo, 1, c.P));
    ratio = Math.ceil(ratio * o.quant - 1e-6) / o.quant;
    const rEnd = o.r * p * ratio * pres;
    const u = Math.max(0, Math.min(1, (t - c0) / (c1 - c0)));
    const e = 1 - smoothstep(o.d[0], o.d[1], t - c.hold);
    const rad = rEnd * Math.pow(Math.max(e, 0), o.shrink);
    const g = smoothstep(o.gap[0], o.gap[1], u);
    const side = p - (p - 2 * rad) * g;
    /* A cell is either the whole photograph square (side = cell, not yet
       started) or a circle: the moment it starts to contract it is round, so no
       square cell or outline ever shows between the photograph and its dots. */
    const corner = side < p - 1e-6 ? side / 2 : 0;
    const flat = smoothstep(o.flat[0], o.flat[1], u);
    let y = c.Y;
    if (pres > 0) {
      /* A dot climbs the ramp to keep part of its cell's light, measured at its
         size at rest, then dims along the ramp as it lets go. */
      const restSide = p - (p - 2 * rEnd) * g;
      const restCorner = restSide < p - 1e-6 ? restSide / 2 : 0;
      const area = (restSide * restSide - (4 - Math.PI) * restCorner * restCorner) / (p * p);
      y = Math.max(y, Math.min(top, y * Math.pow(Math.max(area, 0.05), -o.lift)));
      y = YG + (y - YG) * (1 - o.dim + o.dim * e);
    } else {
      /* A cell with no dot to keep goes dark as it closes. */
      y = YG + (y - YG) * Math.pow(side / p, 2);
    }
    if (c.sc) y = y * (1 - c.sc) + YG * c.sc;
    out.side = side;
    out.corner = corner;
    out.flat = flat;
    out.u = u;
    out.y = y;
    return out;
  }

  /* A dot needs dotted neighbours, and a group enough dots: lone dots are killed. */
  const fin = new Uint8Array(N); // 0 empty, 1 dot, 2 photo or condensing
  const scratch: CellState = { side: 0, corner: 0, flat: 0, u: 0, y: 0 };
  function classify(): void {
    for (const c of cellsList) {
      state(c, c.T, scratch);
      fin[c.k] = scratch.side < 2 * o.rMin * p ? 0 : scratch.u >= 1 ? 1 : 2;
    }
  }
  classify();
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < R; j++) {
      for (let i = 0; i < C; i++) {
        const k = j * C + i;
        if (fin[k] !== 1) continue;
        let neighbours = 0;
        for (const [nx, ny] of N8) {
          const xx = i + nx;
          const yy = j + ny;
          if (xx >= 0 && yy >= 0 && xx < C && yy < R && fin[yy * C + xx]) neighbours++;
        }
        if (neighbours < o.iso) kill[k] = 1;
      }
    }
    classify();
  }
  const dots = new Uint8Array(N);
  const anchors = new Uint8Array(N);
  for (let k = 0; k < N; k++) {
    dots[k] = fin[k] ? 1 : 0;
    anchors[k] = fin[k] === 2 ? 1 : 0;
  }
  const kept = sieve(dots, C, R, o.isoMin, anchors);
  for (let k = 0; k < N; k++) if (dots[k] && !kept[k]) kill[k] = 1;

  /* The canvas, at whole device pixels. */
  const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  /* The veil over the photograph, as a small image scaled up smoothly. */
  const VEIL_STEP = 8;
  const veilW = Math.ceil(W / VEIL_STEP) + 1;
  const veilH = Math.ceil(H / VEIL_STEP) + 1;
  const veil = document.createElement("canvas");
  veil.width = veilW;
  veil.height = veilH;
  const veilCtx = veil.getContext("2d");
  if (!veilCtx) return null;
  const veilData = veilCtx.createImageData(veilW, veilH);
  for (let vy = 0; vy < veilH; vy++) {
    for (let vx = 0; vx < veilW; vx++) {
      const at = (vy * veilW + vx) * 4;
      veilData.data[at] = PHOTO_RAMP[0][0];
      veilData.data[at + 1] = PHOTO_RAMP[0][1];
      veilData.data[at + 2] = PHOTO_RAMP[0][2];
      veilData.data[at + 3] = Math.round(255 * veilAt(vx * VEIL_STEP, vy * VEIL_STEP));
    }
  }
  veilCtx.putImageData(veilData, 0, 0);

  /* Settle: each cell runs its own condensation, once, its turn coming along
     the field, so the photograph condenses with the flow of the ice. */
  const SPREAD = 700;
  const DURATION = 500;
  const tLo = c0 - 0.02;
  const span = Math.max(0.05, o.d[1] - c0);
  const s: CellState = { side: 0, corner: 0, flat: 0, u: 0, y: 0 };

  const paint = (now: number): void => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const clip = new Path2D();
    const flats = new Map<string, number[]>();
    for (const c of cellsList) {
      let t = c.T;
      if (now !== Infinity && t > tLo) {
        let f = (now - Math.max(0, Math.min(1, (t - c0) / span)) * SPREAD) / DURATION;
        f = Math.max(0, Math.min(1, f));
        f = f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2;
        t = tLo + (t - tLo) * f;
      }
      state(c, t, s);
      if (s.side < 2 * o.rMin * p && (s.flat > 0.5 || s.u > 0)) continue;
      const cx = c.x + p / 2;
      const cy = c.y + p / 2;
      if (o.snap && s.side < p) {
        /* Whole device pixels: a tile's edges on the pixel grid, a dot's radius in half pixels. */
        if (s.corner >= s.side / 2 - 1e-3) {
          s.side = Math.max(2 * o.rMin * p, Math.round(s.side * dpr) / dpr);
          s.corner = s.side / 2;
        } else {
          const edge = Math.round((cx - s.side / 2) * dpr) / dpr;
          s.side = 2 * (cx - edge);
          s.corner = Math.min(s.corner, s.side / 2);
        }
      }
      const h = s.side / 2;
      if (s.flat < 1) {
        if (s.side >= p - 1e-6) clip.rect(c.x, c.y, p, p);
        else clip.roundRect(cx - h, cy - h, s.side, s.side, s.corner);
      }
      if (s.flat > 0) {
        const key = `${Math.round(stepOf(s.y))}|${Math.round(s.flat * 16)}`;
        const bucket = flats.get(key);
        if (bucket) bucket.push(cx, cy, s.side, s.corner);
        else flats.set(key, [cx, cy, s.side, s.corner]);
      }
    }
    /* The photograph, inside every cell that still shows it. */
    ctx.save();
    ctx.clip(clip);
    ctx.drawImage(img, 0, 0, photo.cols * photo.block, photo.rows * photo.block, G.px, G.py, G.pw, G.ph);
    ctx.drawImage(veil, 0, 0, veil.width, veil.height, 0, 0, veil.width * VEIL_STEP, veil.height * VEIL_STEP);
    ctx.restore();
    /* The flat colour over it, then alone. */
    for (const [key, bucket] of flats) {
      const [step, flatness] = key.split("|").map(Number);
      ctx.fillStyle = `rgba(${RGB[step]},${flatness / 16})`;
      ctx.beginPath();
      for (let n = 0; n < bucket.length; n += 4) {
        const [bx, by, side, corner] = [bucket[n], bucket[n + 1], bucket[n + 2], bucket[n + 3]];
        const half = side / 2;
        if (corner >= half - 1e-3) {
          ctx.moveTo(bx + half, by);
          ctx.arc(bx, by, half, 0, Math.PI * 2);
        } else if (corner <= 1e-3) ctx.rect(bx - half, by - half, side, side);
        else ctx.roundRect(bx - half, by - half, side, side, corner);
      }
      ctx.fill();
    }
  };

  paint(Infinity);
  let frame = 0;
  if (o.settle) {
    let start: number | null = null;
    const step = (timestamp: number): void => {
      if (start === null) start = timestamp;
      const now = timestamp - start;
      if (now >= SPREAD + DURATION) {
        paint(Infinity);
        frame = 0;
        return;
      }
      paint(now);
      frame = requestAnimationFrame(step);
    };
    paint(0);
    frame = requestAnimationFrame(step);
  }
  return { cancel: () => frame && cancelAnimationFrame(frame) };
}
