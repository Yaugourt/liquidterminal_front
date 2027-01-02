"use client";

import type { DataTableColumn } from "@/components/socle/DataTable";
import { ReportChapter, ReportSheet, type ReportFinding } from "@/components/socle/ReportSheet";
import type { Block, DistributionResultClass, DistributionSizeClass, FileWindow, TradersDistribution } from "@/services/traders";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { ReportFigure, ReportTable } from "../../../perpetuals/shared/report-parts";
import { countText, missingText, oldText, pctText, signedUsdText, SIZE_TEXT, usdText, WINDOW_SHORT } from "../../shared/labels";
import { neverTradedText } from "../../shared/sizes";
import { topText, VALUE_NOW_NOTE, valueMeasure } from "../model";

const tone = (value: number) => (value > 0 ? "text-up" : value < 0 ? "text-down" : undefined);
const share = (part: number, whole: number) => (whole > 0 ? part / whole : null);

const SIZE_COLUMNS: DataTableColumn<DistributionSizeClass>[] = [
  { id: "class", header: "Value now", width: "minmax(84px,1.2fr)", cell: (row) => SIZE_TEXT[row.key] },
  { id: "accounts", header: "Accounts", width: "64px", numeric: true, cell: (row) => countText(row.accounts) },
  { id: "accountShare", header: "Of accounts", width: "72px", numeric: true, cell: (row) => pctText(row.accountShare) },
  { id: "valueShare", header: "Of value", width: "64px", numeric: true, cell: (row) => pctText(row.valueShare) },
];

const RESULT_COLUMNS: DataTableColumn<DistributionResultClass>[] = [
  { id: "class", header: "Value now", width: "minmax(84px,1.2fr)", cell: (row) => SIZE_TEXT[row.key] },
  { id: "traded", header: "Traded", width: "56px", numeric: true, cell: (row) => countText(row.traded) },
  { id: "inGain", header: "In gain", width: "60px", numeric: true, cell: (row) => pctText(share(row.inGain, row.traded)) },
  { id: "net", header: "Net", width: "84px", numeric: true, cell: (row) => <span className={tone(row.net)}>{signedUsdText(row.net)}</span> },
];

type Measure = "value" | "volume" | "gains" | "losses";
interface TopRow {
  top: number;
  shares: Record<Measure, { share: number | null; population: number }>;
}
const TOP_COLUMNS = (cell: (row: TopRow, m: Measure) => React.ReactNode): DataTableColumn<TopRow>[] => [
  { id: "top", header: "Largest", width: "minmax(76px,1.1fr)", cell: (row) => topText(row.top, true) },
  { id: "value", header: "Value now", width: "minmax(44px,1fr)", numeric: true, cell: (row) => cell(row, "value") },
  { id: "volume", header: "Volume", width: "minmax(44px,1fr)", numeric: true, cell: (row) => cell(row, "volume") },
  { id: "gains", header: "Gains", width: "minmax(44px,1fr)", numeric: true, cell: (row) => cell(row, "gains") },
  { id: "losses", header: "Losses", width: "minmax(44px,1fr)", numeric: true, cell: (row) => cell(row, "losses") },
];

/** The Report of the Distribution, for one window of results: the listed accounts by size and how few hold what. */
export function DistributionReport({ data, readAt, window }: { data: TradersDistribution; readAt: number; window: FileWindow }) {
  const g = data.glance.data;
  const sizes = data.sizes.data;
  const c = data.concentration.data;
  const r = data.resultBySize.data?.windows[window] ?? null;
  const s = data.spread.data?.windows[window] ?? null;
  const short = WINDOW_SHORT[window];
  const notRead = (what: string, block: Block<unknown>) => <p className="text-text-secondary">{missingText(what, block)}</p>;
  const held = c ? valueMeasure(c) : null;
  const never = g?.neverTraded ?? null;
  /** Both readings of the value: all the listed accounts, and the ones that have traded. */
  const halfText = c && held ? `Half of the value listed sits in ${countText(c.value.half)} accounts${held.traded ? `; of the value of the accounts that have traded, in ${countText(held.measure.half)}` : ""}.` : "";
  const findings: ReportFinding[] = [
    ...(g ? [{ id: "million", text: `${countText(g.millionPlus.accounts)} listed accounts of $1M or more hold ${pctText(g.millionPlus.valueShare)} of the value listed.` }] : []),
    ...(g && never ? [{ id: "never", text: `${neverTradedText(never, g.valueListed)} listed.` }] : []),
    ...(c?.value.half != null ? [{ id: "half", text: halfText }] : []),
  ];
  const cw = c?.windows[window] ?? null;
  const measures = held && cw ? { value: held.measure, volume: cw.volume, gains: cw.gains, losses: cw.losses } : null;
  const topRows: TopRow[] =
    measures
      ? measures.value.tops.map((entry) => ({
          top: entry.top,
          shares: Object.fromEntries((Object.keys(measures) as Measure[]).map((m) => [m, { share: measures[m].tops.find((t) => t.top === entry.top)?.share ?? null, population: measures[m].population }])) as TopRow["shares"],
        }))
      : [];
  const topCell = (row: TopRow, m: Measure) => (row.shares[m].share === null ? <NoData reason={`The largest ${countText(row.top)} reach all ${countText(row.shares[m].population)} accounts`} /> : pctText(row.shares[m].share));

  return (
    <ReportSheet
      kicker="Traders"
      title="How the listed accounts split by size"
      deck="The accounts of Hyperliquid's ranking file by their value now, how few of them hold the value, the volume, the gains and the losses, and how their results spread. Listed accounts only, not all of Hyperliquid."
      readAt={new Date(readAt)}
      findings={findings}
      sources={[{ n: 1, label: "Hyperliquid, public ranking file (listed accounts, values, results per window)" }]}
    >
      <ReportChapter
        id="sizes"
        n={1}
        subject="Listed accounts"
        title="By size"
        figure={
          sizes && (
            <ReportFigure label="Table 1" caption="Listed accounts by their value now" note="Value now, not at the start. Each share column adds up to 100%.">
              <ReportTable caption="Listed accounts by their value now" columns={SIZE_COLUMNS} rows={sizes.classes} rowId={(row) => row.key} />
            </ReportFigure>
          )
        }
      >
        {g && sizes ? (
          <p>{`The file lists ${countText(g.listed)} accounts worth ${usdText(g.valueListed)} in all. The median listed account is worth ${usdText(g.median)}, the mean ${usdText(g.mean)}.${never ? ` ${neverTradedText(never, g.valueListed)} listed: no volume in any window of the file, all time included, and the file does not say who they are.` : ""} What an account holds in a vault counts in its value, and the vaults are listed too: that money is in the total twice.${oldText(data.glance)}`}</p>
        ) : (
          notRead("The size classes", data.sizes)
        )}
      </ReportChapter>
      <ReportChapter
        id="concentration"
        n={2}
        subject="Listed accounts"
        title="How few hold what"
        figure={
          measures && (
            <ReportFigure label="Table 2" caption={`Share held by the largest listed accounts, ${short}`} note={`Of the accounts listed, not of the market. Value is now${held?.traded ? ", of the accounts that have traded" : ""}; the others are over the window.`}>
              <ReportTable caption="Share held by the largest listed accounts" columns={TOP_COLUMNS(topCell)} rows={topRows} rowId={(row) => String(row.top)} />
            </ReportFigure>
          )
        }
      >
        {c && cw ? (
          <p>{`${halfText} Over ${short}, half of the volume comes from ${countText(cw.volume.half)} of the ${countText(cw.volume.population)} accounts that traded, half of the gains from ${countText(cw.gains.half)} of the ${countText(cw.gains.population)} in gain, half of the losses from ${countText(cw.losses.half)} of the ${countText(cw.losses.population)} in loss.${oldText(data.concentration)}`}</p>
        ) : (
          notRead("The concentration", data.concentration)
        )}
      </ReportChapter>
      <ReportChapter
        id="result-by-size"
        n={3}
        subject="Accounts that traded"
        title="Result by size"
        figure={
          r && (
            <ReportFigure label="Table 3" caption={`Listed accounts that traded, ${short}, by their value now`} note={VALUE_NOW_NOTE}>
              <ReportTable caption={`Listed accounts that traded, ${short}, by their value now`} columns={RESULT_COLUMNS} rows={r.classes} rowId={(row) => row.key} />
            </ReportFigure>
          )
        }
      >
        {r ? (
          <p>{`${countText(r.traded)} listed accounts traded over ${short}, for a net of ${signedUsdText(r.classes.reduce((sum, row) => sum + row.net, 0))}. Table 3 gives the same by size class.${oldText(data.resultBySize)}`}</p>
        ) : (
          notRead("The results by size", data.resultBySize)
        )}
      </ReportChapter>
      <ReportChapter id="spread" n={4} subject="Accounts that traded" title="Results spread">
        {s && data.spread.data ? (
          <p>{`Over ${short}, the median result of the ${countText(s.traded)} listed accounts that traded is ${signedUsdText(s.median)}; ${pctText(share(s.nearZero, s.traded))} of them end within ${usdText(data.spread.data.nearZeroUsd)} of zero.${oldText(data.spread)}`}</p>
        ) : (
          notRead("The spread of results", data.spread)
        )}
      </ReportChapter>
    </ReportSheet>
  );
}
