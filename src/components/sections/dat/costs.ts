import type { DatCompany, DatOverview } from "@/services/dat";
import { latestRows, statementRows, type StatementRow } from "./bits";

/** The cost each a company states, laid on the days of the closes. */
export interface CostLine {
  company: DatCompany;
  /** What it states, oldest first: a cost each, as of a day. */
  stated: { asOf: string; perHypeUsd: number }[];
  /** One value a close: the last cost stated by that day, null before the first one. */
  values: (number | null)[];
  /** The closes that fall on an as-of day. */
  dots: number[];
}
export interface CostChart {
  days: string[];
  closes: number[];
  lines: CostLine[];
  /** Companies whose statements never give a cost each. */
  without: DatCompany[];
  /** Statements that give a total cost and no cost each: named, never divided. */
  totalOnly: { ticker: string; asOf: string }[];
}

/**
 * The closes of HYPE and the costs the companies publish. A cost is dated: the line holds it from its as-of day to the next
 * one the company states, and nothing is worked out in between. Null without closes or without any cost.
 */
export function costChart(data: DatOverview): CostChart | null {
  const closes = data.closes?.data;
  if (!closes || closes.days.length < 2) return null;
  const rows = statementRows(data);
  const lines: CostLine[] = [];
  const without: DatCompany[] = [];
  for (const { company } of latestRows(rows)) {
    const byDay = new Map<string, number>();
    for (const row of rows) if (row.companyId === company.id && row.cost?.perHypeUsd != null && !byDay.has(row.asOf)) byDay.set(row.asOf, row.cost.perHypeUsd);
    const stated = [...byDay].map(([asOf, perHypeUsd]) => ({ asOf, perHypeUsd })).sort((a, b) => a.asOf.localeCompare(b.asOf));
    if (stated.length === 0) {
      without.push(company);
      continue;
    }
    const values = closes.days.map((day) => stated.findLast((one) => one.asOf <= day)?.perHypeUsd ?? null);
    lines.push({ company, stated, values, dots: stated.map((one) => closes.days.indexOf(one.asOf)).filter((index) => index >= 0) });
  }
  if (lines.length === 0) return null;
  return {
    days: closes.days,
    closes: closes.usd,
    lines,
    without,
    totalOnly: rows.flatMap((row) => (row.cost && row.cost.perHypeUsd === null ? [{ ticker: row.company.ticker, asOf: row.asOf }] : [])),
  };
}

/** The last close against the latest cost a company states: a fraction, positive when the close is above. */
export const closeOverCost = (chart: CostChart, line: CostLine) => chart.closes[chart.closes.length - 1] / line.stated[line.stated.length - 1].perHypeUsd - 1;

/** A statement that comes with a cost, and the close of HYPE on the day it is stated for. */
export interface CostRow {
  row: StatementRow;
  close: number | null;
  /** That close against the cost each; null without one of the two. */
  against: number | null;
}
/** Every statement with a cost, the newest first. */
export function costRows(data: DatOverview): CostRow[] {
  const closes = data.closes?.data;
  return statementRows(data).flatMap((row): CostRow[] => {
    if (!row.cost) return [];
    const at = closes ? closes.days.indexOf(row.asOf) : -1;
    const close = closes && at >= 0 ? closes.usd[at] : null;
    return [{ row, close, against: close === null || row.cost.perHypeUsd === null ? null : close / row.cost.perHypeUsd - 1 }];
  });
}
