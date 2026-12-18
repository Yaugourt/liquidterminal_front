"use client";

import { ReportChapter, ReportSheet, type ReportFinding } from "@/components/socle/ReportSheet";
import type { TradersOverview } from "@/services/traders";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { countText, pctText, signedUsdText, stampText, usdText } from "../../shared/labels";

/**
 * The Report of the Traders Overview: the same figures written as sentences about populations (addresses that traded,
 * listed accounts, the cohort), never about a person. A chapter whose block was not read says so in one line.
 */
export function TradersReport({ data, range }: { data: TradersOverview; range: { from: number; to: number } }) {
  const g = data.glance.data;
  const week = data.winners.data?.windows.find((row) => row.window === "week") ?? null;
  const size = data.accountSize.data;
  const top10 = data.concentration.data?.rows.find((row) => row.top === 10) ?? null;
  const liq = data.liquidated.data;
  const positions = data.positions.data;
  const notRead = (what: string) => <p className="text-text-secondary">{`${what} could not be read for this Report.`}</p>;

  const findings: ReportFinding[] = [
    ...(g?.traded24h ? [{ id: "traded", text: `${countText(g.traded24h.count)} addresses traded in the last 24 hours.` }] : []),
    ...(week && week.traded > 0 ? [{ id: "winners", text: `${pctText(week.inGain / week.traded)} of the listed accounts that traded in 7 days are in gain over the week.` }] : []),
    ...(top10?.volumeShare != null ? [{ id: "concentration", text: `The 10 largest listed accounts hold ${pctText(top10.volumeShare)} of the week's listed volume.` }] : []),
    ...(liq ? [{ id: "liquidated", text: `${countText(liq.wallets)} wallets were liquidated in ${liq.hours} hours.` }] : []),
  ];

  return (
    <ReportSheet
      kicker="Traders"
      title="Who trades on Hyperliquid, counted three ways"
      deck="Addresses that traded, accounts Hyperliquid lists, and the cohort of top traders: three populations, never added together."
      readAt={new Date(range.from)}
      findings={findings}
      sources={[
        { n: 1, label: "Hyperliquid, public ranking file (listed accounts, names set by holders)" },
        { n: 2, label: "The data source, 24 hour count and rankings of addresses that traded" },
        { n: 3, label: "Liquid Terminal API, liquidation table and positioning cohort" },
      ]}
    >
      <ReportChapter id="traded" n={1} subject="Addresses that traded" title="How many addresses traded">
        {g ? (
          <p>
            {g.traded24h ? `${countText(g.traded24h.count)} addresses had at least one fill in the last 24 hours (read ${stampText(g.traded24h.readAt)}). ` : <NoData reason="The 24 hour count was not read" />}
            {g.traded7d ? `${countText(g.traded7d.count)} traded in 7 days, ` : ""}
            {g.traded30d ? `${countText(g.traded30d.count)} in 30 days` : ""}
            {g.tradedAll ? ` and ${countText(g.tradedAll.count)} since the source starts.` : "."}
          </p>
        ) : (
          notRead("The counts of addresses")
        )}
      </ReportChapter>
      <ReportChapter id="winners" n={2} subject="Listed accounts" title="Results of the listed accounts that traded">
        {week && size ? (
          <p>{`Hyperliquid's ranking file lists ${countText(size.listed)} accounts worth ${usdText(size.valueListed)} now. ${countText(week.traded)} of them traded in 7 days: ${countText(week.inGain)} are in gain, ${countText(week.inLoss)} in loss, for a net of ${signedUsdText(week.net)}. These are listed accounts only, not all traders.`}</p>
        ) : (
          notRead("The ranking file")
        )}
      </ReportChapter>
      <ReportChapter id="concentration" n={3} subject="Listed accounts" title="How concentrated the week is">
        {top10 && top10.volumeShare !== null && top10.gainsShare !== null ? (
          <p>{`Among the listed accounts that traded this week, the 10 largest by volume hold ${pctText(top10.volumeShare)} of the volume, and the 10 largest by gains hold ${pctText(top10.gainsShare)} of the gains.`}</p>
        ) : (
          notRead("The concentration")
        )}
      </ReportChapter>
      <ReportChapter id="liquidated" n={4} subject="Liquidations" title="Wallets liquidated">
        {liq ? (
          <p>{`In the last ${liq.hours} hours our liquidation table records ${countText(liq.events)} events (${countText(liq.longs)} longs, ${countText(liq.shorts)} shorts) for ${usdText(liq.notional)}, on ${countText(liq.wallets)} wallets, ${countText(liq.walletsRepeat)} of them more than once. The largest event is ${usdText(liq.largest)}.`}</p>
        ) : (
          notRead("The liquidation table")
        )}
      </ReportChapter>
      <ReportChapter id="positions" n={5} subject="Top traders" title="Open positions of the cohort">
        {positions ? (
          <p>{`The positioning loop read ${countText(positions.addressesRead)} of the ${countText(positions.cohortSize)} addresses it picked from the 24 hour lists. They hold ${countText(positions.positionsOpen)} open positions on native perpetuals. This is a cohort of top traders, not the market.`}</p>
        ) : (
          notRead("The cohort")
        )}
      </ReportChapter>
    </ReportSheet>
  );
}
