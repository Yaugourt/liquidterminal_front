"use client";

import { ReportChapter, ReportSheet, type ReportFinding } from "@/components/socle/ReportSheet";
import type { FileWindow, TradersDistribution } from "@/services/traders";
import { countText, pctText, signedUsdText, SIZE_TEXT, usdText, WINDOW_SHORT } from "../../shared/labels";
import { VALUE_NOW_NOTE } from "../model";

/** The Report of the Distribution, for one window of results: the listed accounts by size and how few hold what. */
export function DistributionReport({ data, readAt, window }: { data: TradersDistribution; readAt: number; window: FileWindow }) {
  const g = data.glance.data;
  const sizes = data.sizes.data;
  const c = data.concentration.data;
  const r = data.resultBySize.data?.windows[window] ?? null;
  const s = data.spread.data?.windows[window] ?? null;
  const short = WINDOW_SHORT[window];
  const notRead = (what: string) => <p className="text-text-secondary">{`${what} could not be read for this Report.`}</p>;
  const findings: ReportFinding[] = [
    ...(g ? [{ id: "million", text: `${countText(g.millionPlus.accounts)} listed accounts of $1M or more hold ${pctText(g.millionPlus.valueShare)} of the value listed.` }] : []),
    ...(c?.value.half != null ? [{ id: "half", text: `Half of the value listed sits in ${countText(c.value.half)} accounts.` }] : []),
  ];
  const share = (part: number, whole: number) => (whole > 0 ? part / whole : null);

  return (
    <ReportSheet
      kicker="Traders"
      title="How the listed accounts split by size"
      deck="The accounts of Hyperliquid's ranking file by their value now, how few of them hold the value, the volume, the gains and the losses, and how their results spread. Listed accounts only, not all of Hyperliquid."
      readAt={new Date(readAt)}
      findings={findings}
      sources={[{ n: 1, label: "Hyperliquid, public ranking file (listed accounts, values, results per window)" }]}
    >
      <ReportChapter id="sizes" n={1} subject="Listed accounts" title="By size">
        {g && sizes ? (
          <p>
            {`The file lists ${countText(g.listed)} accounts worth ${usdText(g.valueListed)} in all. The median listed account is worth ${usdText(g.median)}, the mean ${usdText(g.mean)}. `}
            {sizes.classes.map((row) => `${SIZE_TEXT[row.key]}: ${countText(row.accounts)} accounts (${pctText(row.accountShare)}), ${pctText(row.valueShare)} of the value`).join("; ")}.
          </p>
        ) : (
          notRead("The size classes")
        )}
      </ReportChapter>
      <ReportChapter id="concentration" n={2} subject="Listed accounts" title="How few hold what">
        {c ? (
          <p>{`Half of the value sits in ${countText(c.value.half)} accounts. Over ${short}, half of the volume comes from ${countText(c.windows[window].volume.half)} of the ${countText(c.windows[window].volume.population)} accounts that traded, half of the gains from ${countText(c.windows[window].gains.half)} of the ${countText(c.windows[window].gains.population)} in gain, half of the losses from ${countText(c.windows[window].losses.half)} of the ${countText(c.windows[window].losses.population)} in loss.`}</p>
        ) : (
          notRead("The concentration")
        )}
      </ReportChapter>
      <ReportChapter id="result-by-size" n={3} subject="Accounts that traded" title="Result by size">
        <p className="text-text-secondary">{VALUE_NOW_NOTE}</p>
        {r ? (
          <p>{r.classes.map((row) => `${SIZE_TEXT[row.key]}: ${countText(row.traded)} traded, ${pctText(share(row.inGain, row.traded))} in gain, net ${signedUsdText(row.net)}`).join("; ")}.</p>
        ) : (
          notRead("The results by size")
        )}
      </ReportChapter>
      <ReportChapter id="spread" n={4} subject="Accounts that traded" title="Results spread">
        {s && data.spread.data ? (
          <p>{`Over ${short}, the median result of the ${countText(s.traded)} listed accounts that traded is ${signedUsdText(s.median)}; ${pctText(share(s.nearZero, s.traded))} of them end within ${usdText(data.spread.data.nearZeroUsd)} of zero.`}</p>
        ) : (
          notRead("The spread of results")
        )}
      </ReportChapter>
    </ReportSheet>
  );
}
