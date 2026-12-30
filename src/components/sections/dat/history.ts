import type { DatCompany, DatOverview } from "@/services/dat";
import { latestRows, statementRows, type StatementRow } from "./bits";

/*
 * The charts of the DAT page drawn from the dated statements and, for the value, from the daily closes of HYPE the page
 * already has. Nothing is entered here and nothing is guessed: a figure holds from its day until the next one the company
 * states, and what it held in between is not known. Pure: no clock.
 */

const DAY_MS = 86_400_000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

/** The figure kept for each day a company states one, oldest first. A second document of the same day is left out. */
function keptRows(rows: readonly StatementRow[], companyId: string): StatementRow[] {
  return rows.filter((row) => row.companyId === companyId && row.change.kind !== "sameDay").sort((a, b) => a.asOf.localeCompare(b.asOf));
}

/** The same by company, in the order of the page. One with no figure of its own (each repeats a day) is left out. */
const keptByCompany = (rows: readonly StatementRow[]) =>
  latestRows(rows)
    .map(({ company }) => ({ company, stated: keptRows(rows, company.id) }))
    .filter(({ stated }) => stated.length > 0);

/* ---- what each company holds, statement by statement ---- */

export interface HeldLine {
  company: DatCompany;
  stated: StatementRow[];
  /** The last figure stated by each day, up to the day of the latest one; null before the first and after the latest. */
  values: (number | null)[];
  /** The latest figure, from its day on: no document says more. */
  since: (number | null)[];
  dots: number[];
}
export interface HeldHistory {
  /** From the first day stated to the day the documents were last checked. */
  days: string[];
  lines: HeldLine[];
}

export function heldHistory(data: DatOverview): HeldHistory | null {
  const rows = statementRows(data);
  if (rows.length === 0) return null;
  const asOf = rows.map((row) => row.asOf).sort();
  const last = asOf[asOf.length - 1] > data.checkedOn ? asOf[asOf.length - 1] : data.checkedOn;
  const days: string[] = [];
  for (let ms = Date.parse(asOf[0]); ms <= Date.parse(last); ms += DAY_MS) days.push(isoDay(ms));
  if (days.length < 2) return null;
  const lines = keptByCompany(rows).map(({ company, stated }): HeldLine => {
    const latest = stated[stated.length - 1];
    return {
      company,
      stated,
      values: days.map((day) => (day > latest.asOf ? null : (stated.findLast((row) => row.asOf <= day)?.hype ?? null))),
      since: days.map((day) => (day >= latest.asOf ? latest.hype : null)),
      dots: stated.map((row) => days.indexOf(row.asOf)),
    };
  });
  return lines.length > 0 ? { days, lines } : null;
}

/* ---- what the declared HYPE is worth, day by day ---- */

export interface ValueHistory {
  days: string[];
  closes: number[];
  /** The last figure of each company by that day, added. */
  held: number[];
  /** That sum at the close of the day. */
  values: number[];
  /** Companies with a figure by that day. */
  counted: number[];
  /** The days on which a figure is stated. */
  dots: number[];
  /** The first day each company is counted, oldest first. */
  joined: { ticker: string; from: string }[];
  highest: { day: string; usd: number };
  /** The change from the first day to the last one: what the new figures bring, at the close of their day, and what the price does. */
  fromStatements: number;
  fromPrice: number;
}

/** The sum of the last figures stated by each day, at the close of HYPE that day. Null without closes. */
export function valueHistory(data: DatOverview): ValueHistory | null {
  const closes = data.closes?.data;
  if (!closes || closes.days.length < 2) return null;
  const rows = statementRows(data);
  const companies = keptByCompany(rows);
  if (companies.length === 0) return null;
  const known = closes.days.map((day) => companies.flatMap(({ stated }) => stated.findLast((row) => row.asOf <= day)?.hype ?? []));
  const held = known.map((amounts) => amounts.reduce((sum, hype) => sum + hype, 0));
  const values = held.map((hype, index) => hype * closes.usd[index]);
  const top = values.indexOf(Math.max(...values));
  let [fromStatements, fromPrice] = [0, 0];
  for (let i = 1; i < values.length; i++) {
    fromStatements += (held[i] - held[i - 1]) * closes.usd[i];
    fromPrice += held[i - 1] * (closes.usd[i] - closes.usd[i - 1]);
  }
  return {
    days: closes.days,
    closes: closes.usd,
    held,
    values,
    counted: known.map((amounts) => amounts.length),
    dots: [...new Set(companies.flatMap(({ stated }) => stated.map((row) => closes.days.indexOf(row.asOf))))].filter((index) => index >= 0).sort((a, b) => a - b),
    joined: companies.map(({ company, stated }) => ({ ticker: company.ticker, from: stated[0].asOf })).sort((a, b) => a.from.localeCompare(b.from)),
    highest: { day: closes.days[top], usd: values[top] },
    fromStatements,
    fromPrice,
  };
}

/* ---- how fast it changes ---- */

/** Two figures of one company that follow each other. */
export interface Pace {
  id: string;
  company: DatCompany;
  from: string;
  to: string;
  days: number;
  hype: number;
  roundedTo: number;
  /** The change over the days between the two: an average, since nothing is stated in between. */
  perDay: number;
}

/** Every pair, the newest first. */
export function paces(data: DatOverview): Pace[] {
  return statementRows(data).flatMap(({ id, company, asOf, change }): Pace[] => {
    if (change.kind !== "changed") return [];
    const days = daysBetween(change.since, asOf);
    return days <= 0 ? [] : [{ id, company, from: change.since, to: asOf, days, hype: change.hype, roundedTo: change.roundedTo, perDay: change.hype / days }];
  });
}

/** The pairs of the company that has the most, oldest first: the only ones worth a chart. Null under two. */
export function longestPace(data: DatOverview): Pace[] | null {
  const all = paces(data);
  const best = data.companies.map(({ id }) => all.filter((pace) => pace.company.id === id)).reduce<Pace[]>((most, one) => (one.length > most.length ? one : most), []);
  return best.length < 2 ? null : [...best].sort((a, b) => a.from.localeCompare(b.from));
}

/* ---- how late a figure is known ---- */

export interface Delay {
  row: StatementRow;
  days: number;
}
export interface Delays {
  /** One a statement: by company, the largest first, then the newest first. */
  rows: Delay[];
  /** The middle one; between the two middle ones when their number is even. */
  median: number;
  longest: Delay;
  from: string;
  to: string;
}

export function delays(data: DatOverview): Delays | null {
  const all = statementRows(data);
  if (all.length === 0) return null;
  const order = latestRows(all).map((row) => row.companyId);
  const rows = all
    .map((row): Delay => ({ row, days: daysBetween(row.asOf, row.publishedOn) }))
    .sort((a, b) => order.indexOf(a.row.companyId) - order.indexOf(b.row.companyId) || b.row.asOf.localeCompare(a.row.asOf) || b.row.publishedOn.localeCompare(a.row.publishedOn));
  const sorted = rows.map((one) => one.days).sort((a, b) => a - b);
  const middle = sorted.length / 2;
  return {
    rows,
    median: (sorted[Math.ceil(middle) - 1] + sorted[Math.floor(middle)]) / 2,
    longest: rows.reduce((best, one) => (one.days > best.days ? one : best)),
    from: all.reduce((day, row) => (row.asOf < day ? row.asOf : day), all[0].asOf),
    to: all.reduce((day, row) => (row.publishedOn > day ? row.publishedOn : day), all[0].publishedOn),
  };
}
