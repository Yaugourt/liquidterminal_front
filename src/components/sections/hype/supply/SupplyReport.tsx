"use client";

import type { HypeSupply } from "@/services/hype";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { countText, hypeText, priceText, shareText, stampText, usdText } from "../shared/format";
import { ChapterTable, HypeReport, hypeSources, PAIR_COLUMNS, type HypeChapter } from "../shared/report";
import { COHORT_COLUMNS, cohortRows, GENESIS_COLUMNS, genesisRows, HOLDER_COLUMNS, VALUE_COLUMNS, WALK_REPORT_COLUMNS } from "./columns";
import { BarRows, type HeadFigure } from "../shared/HeadFigures";
import { STEP, walkSteps } from "./model";

export function SupplyReport({ data, onRetry }: { data: HypeSupply; onRetry: () => void }) {
  const sources = hypeSources();
  const chapters: HypeChapter[] = [];
  const n = () => chapters.length + 1;
  const { glance, walk, values, staking, genesis, cohorts, topHolders } = data;

  if (walk.data) {
    const rows = walkSteps(walk.data);
    const of = (key: string) => rows.find((row) => row.key === key);
    const circ = of("circulating");
    chapters.push({
      id: "walk",
      subject: "From maximum to circulating",
      title: `${hypeText(circ?.hype)} HYPE circulates, ${shareText(circ?.shareOfMax)} of the maximum`,
      text: (
        <>
          The total supply is {hypeText(of("total")?.hype)}, after {hypeText(of("removedFromMaxSupply")?.hype)} removed from the maximum. From it Hyperliquid leaves out the emissions reserve, {hypeText(of("emissionsReserve")?.hype)}, a non-circulating address, {hypeText(of("nonCirculatingAddress")?.hype)}, and the {hypeText(of("heldByAssistanceFund")?.hype)} held by the Assistance Fund.
          {glance.data?.systemAddress && <> Of the circulating supply, {shareText(glance.data.systemAddress.shareOfCirculating)} sits at the HyperEVM system address.</>} {sources.cite("walk", "Supply of HYPE", walk)}
        </>
      ),
      figure: <ChapterTable n={n()} caption="From the maximum to the circulating supply" note="The last line is Hyperliquid's own figure." columns={WALK_REPORT_COLUMNS} rows={rows} rowId={(row) => row.key} twoLines />,
    });
  }
  if (values.data) {
    const v = values.data;
    const of = (key: string) => v.rows.find((row) => row.key === key);
    chapters.push({
      id: "value",
      subject: "Value",
      title: `At ${priceText(v.priceUsd)}, the circulating supply is worth ${usdText(of("circulating")?.usd)}`,
      text: <>The same price gives {usdText(of("max")?.usd)} for the maximum supply, the fully diluted value. These lines overlap, so they do not add up. {sources.cite("values", "Price and supply", values)}</>,
      figure: <ChapterTable n={n()} caption="Value of each part" note={`At ${priceText(v.priceUsd)}, read ${stampText(v.priceReadAt)}.`} columns={VALUE_COLUMNS} rows={v.rows} rowId={(row) => row.key} twoLines />,
    });
  }
  if (staking.data) {
    const s = staking.data;
    chapters.push({
      id: "staking",
      subject: "Staking",
      title: `${shareText(s.shareOfTotalSupply)} of the total supply is staked`,
      text: <>{hypeText(s.stakedHype)} HYPE is staked with {s.validators.active} active validators.{s.nonCirculatingAddressDelegated && <> Of it, {hypeText(s.nonCirculatingAddressDelegated.hype)} belongs to the non-circulating address, so the share is given of the total supply and not of the circulating one.</>} {sources.cite("staking", "Validators and delegations", staking)}</>,
      figure: (
        <ChapterTable n={n()} caption="Staked HYPE" note="Reward: predicted by the validators, not a promise." columns={PAIR_COLUMNS} rowId={(row) => row.label}
          rows={[
            { label: "Staked, HYPE", value: hypeText(s.stakedHype) },
            { label: "Of total supply", value: shareText(s.shareOfTotalSupply) },
            { label: "Of which the non-circulating address", value: hypeText(s.nonCirculatingAddressDelegated?.hype) || <NoData reason="Its delegations were not read" /> },
            { label: "Of which the Assistance Fund", value: hypeText(s.assistanceFundDelegated?.hype) || <NoData reason="Its delegations were not read" /> },
            { label: "Reward a year, estimate", value: shareText(s.rewardYearEstimate) || <NoData reason="No validator gives a prediction" /> },
          ]}
        />
      ),
    });
  }
  if (cohorts.data) {
    const c = cohorts.data;
    const top = c.cohorts[0];
    const r = c.reconciliation;
    chapters.push({
      id: "cohorts",
      subject: "Holders by size",
      title: `${countText(top?.holders)} addresses hold ${shareText(top?.shareOfHeld)} of the HYPE held by addresses`,
      text: <>{countText(c.holders)} addresses hold {hypeText(c.heldHype)} HYPE, spot plus staked. The first class starts at {countText(top?.minHype)} HYPE{top && top.systemAddresses > 0 && <> and includes {top.systemAddresses} system addresses</>}.{r && <> The supply without the emissions reserve is {hypeText(r.gapHype)} HYPE larger than what these addresses hold. The cause of that gap is not established; the supply was read {stampText(r.supplyReadAt)} and the holders {stampText(r.holdersReadAt)}.</>} {sources.cite("cohorts", "Holders by size", cohorts)}</>,
      figure: <ChapterTable n={n()} caption="Holders by size" note="Share: of the HYPE held by the listed addresses." columns={COHORT_COLUMNS} rows={cohortRows(c)} rowId={(row) => row.key} twoLines />,
    });
  }
  if (genesis.data) {
    const g = genesis.data;
    chapters.push({
      id: "genesis",
      subject: "Genesis",
      title: `${countText(g.recipients)} addresses had a balance at launch`,
      text: <>The {g.largest.length} largest had {shareText(g.largestTotal.shareOfMax)} of the maximum supply, {hypeText(g.largestTotal.hype)} HYPE; the {countText(g.others.recipients)} others shared {hypeText(g.others.hype)}. These are launch balances, not present ones. {sources.cite("genesis", "Launch balances", genesis)}</>,
      figure: <ChapterTable n={n()} caption="Largest balances at launch" note="HYPE at launch." columns={GENESIS_COLUMNS} rows={genesisRows(g)} rowId={(row) => row.id} />,
    });
  }
  if (topHolders.data && topHolders.data.rows.length > 0) {
    const rows = topHolders.data.rows;
    chapters.push({
      id: "top",
      subject: "Largest holders",
      title: `The largest address holds ${hypeText(rows[0].hype)} HYPE`,
      text: <>The {rows.length} largest addresses hold {hypeText(rows.reduce((sum, row) => sum + row.hype, 0))} HYPE together. An address is named only when its role is known. {sources.cite("top", "Largest holders", topHolders)}</>,
      figure: <ChapterTable n={n()} caption={`The ${rows.length} largest addresses`} note="Spot plus staked." columns={HOLDER_COLUMNS.map((column) => (column.numeric ? { ...column, width: "auto" } : column))} rows={rows} rowId={(row) => row.address} twoLines />,
    });
  }
  const figures: HeadFigure[] = [];
  if (walk.data) {
    const rows = walkSteps(walk.data);
    const max = rows[0]?.hype ?? 0;
    figures.push({
      id: "walk",
      caption: "From the maximum supply to the circulating supply",
      note: `Each part taken off is drawn where it leaves the total. Shares of the maximum. ${sources.cite("walk", "Supply of HYPE", walk)}`,
      drawing: <BarRows max={max} heads={{ label: "Step", value: "HYPE", more: "Share" }} rows={rows.map((row) => ({ id: row.key, label: STEP[row.key].label, from: row.from * max, parts: [{ value: row.hype, ink: STEP[row.key].ink }], value: `${row.sign === "minus" ? "-" : ""}${hypeText(row.hype)}`, more: shareText(row.shareOfMax) }))} />,
    });
  }
  return (
    <HypeReport figures={figures} page={data.page} tab="Supply" chapters={chapters} sources={sources} onRetry={onRetry} deck="Where the supply of HYPE sits and who holds it, from the same readings as the Screen."
      method={[
        "The circulating supply is Hyperliquid's own figure. The walk takes from the maximum each part Hyperliquid names and ends on it.",
        "Holders come from the list of a public block explorer, by address, spot plus staked. An address is not a person.",
        "The staked share is of the total supply, because part of the staked HYPE is outside the circulating supply.",
      ]}
    />
  );
}
