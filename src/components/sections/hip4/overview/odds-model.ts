import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatPct } from "@/lib/formatters/numberFormatting";
import type { Hip4OddsData, Hip4OddsKey, Hip4OddsLine, Hip4OddsWindow } from "@/services/hip4/odds-moves";

/* The words of the panel "Whose odds moved". The lines and their order are the back's. */

export const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
/** Under this age the record is young, and the panel says so beside the lines. */
const YOUNG_DAYS = 14;

export const WINDOWS: ReadonlyArray<{ value: Hip4OddsKey; label: string }> = [
  { value: "24h", label: "24h" },
  { value: "7d", label: "7d" },
];
export const WINDOW_WORDS: Readonly<Record<Hip4OddsKey, string>> = { "24h": "24 hours", "7d": "7 days" };

export const oddsText = (odds: number): string => formatPct(odds, { decimals: 1, fallback: "" });
/** A change of odds, in points of probability: `+12.5 points`. */
export const pointsText = (first: number, last: number): string => {
  const points = Math.round((last - first) * 1000) / 10;
  return `${points > 0 ? "+" : ""}${points.toFixed(1)} points`;
};

/** What a line is called: the outcome within its question, else the market's title, with its side when it is not Yes. */
export const outcomeName = (line: Hip4OddsLine): string => `${line.name ?? line.title}${line.side ? ` (${line.side})` : ""}`;

/** Names at the ends of the lines: two outcomes called the same are told apart by their question. */
export function endNames(lines: readonly Hip4OddsLine[]): string[] {
  const names = lines.map(outcomeName);
  return names.map((name, i) => (names.indexOf(name) !== names.lastIndexOf(name) ? `${name} · ${lines[i].title}` : name));
}

/** A window the record is too young for: since when it runs, and how much of the window it has. */
export function collectingText(data: Hip4OddsData, key: Hip4OddsKey): string {
  if (data.since === null) return "Nothing recorded yet";
  const age = Math.max(0, data.windows[key].to - data.since);
  const held = key === "24h" ? `${formatCount(Math.floor(age / HOUR_MS))} of 24 hours` : `${formatCount(Math.floor(age / DAY_MS))} of 7 days`;
  return `Collecting since ${formatUtcDay(data.since)}: ${held}`;
}

/** Why a window has no line; undefined when it has some. */
export function emptyText(data: Hip4OddsData, key: Hip4OddsKey): string | undefined {
  const window = data.windows[key];
  if (!window.ready) return collectingText(data, key);
  if (window.lines.length > 0) return undefined;
  return window.compared === 0 ? "No open outcome was quoted at both ends" : "No odds moved by a point or more";
}

export function youngText(data: Hip4OddsData, key: Hip4OddsKey): string | null {
  if (data.since === null) return null;
  const days = Math.floor(Math.max(0, data.windows[key].to - data.since) / DAY_MS);
  return days < YOUNG_DAYS ? `The record is young: it starts on ${formatUtcDay(data.since)}` : null;
}

export function claimText(window: Hip4OddsWindow, key: Hip4OddsKey): string | undefined {
  const line = window.lines[0];
  return line && `The largest move over ${WINDOW_WORDS[key]} among HIP-4 outcomes: from ${oddsText(line.first)} to ${oddsText(line.last)}.`;
}

/** The line of the panel folded on a phone, for its first window. */
export function oddsSummary(data: Hip4OddsData | null, off: boolean): string {
  if (off) return "Not collected yet";
  if (!data) return "The largest moves of the odds";
  const line = data.windows["24h"].lines[0];
  return line ? `${outcomeName(line)}: ${pointsText(line.first, line.last)} in 24h` : (emptyText(data, "24h") ?? "");
}
