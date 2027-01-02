"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { usePanelShows, usePanelView, useViewRows } from "@/components/socle/PanelView";
import type { AllStakers, Backing, Scope, StakerRow, StakerSizes, StakersGlance, Tier } from "@/services/validators";
import { Address, Fig, Figs, PartsStrip, ReadNotes, underBar, SET_DOOR, SubHead, Tile, Tiles, Val } from "../shared/bits";
import { FoldTable } from "../shared/FoldTable";
import { countText, hypeText, newcomerText, pctText, plural, scopeLine, scopeText, stampText } from "../shared/format";
import { BarRows } from "../shared/HeadFigures";
import { Key } from "../shared/ink";
import { tierSplit } from "../shared/charts-model";
import { MixedBody } from "../shared/MixedBody";
import type { PanelOf } from "../shared/panel";
import { backingLanes, sizeFacts, sizeLanes, spread } from "./charts-model";
import { BackingDots, SizeDots, SizeSteps, sizeUnder, SpreadCharts, TierShares } from "./charts";
import { backingColumns, hasAll, nearColumns, NOT_COUNTED_NOTE, stakerColumns, TIER_LABEL, tierColumns, tierRows, topBars } from "./columns";

const NOTHING = "These addresses delegate nothing";
/** What the lanes take together beside ten rows: four of 96, and as much while few stakers are read and there are fewer lanes. */
const BESIDE_HEIGHT = 384;

export function GlancePanel({ block, state }: PanelOf<StakersGlance>) {
  const d = block?.data ?? null;
  const top = (n: number) => d?.top.find((row) => row.top === n)?.share;
  return (
    <Panel
      id="stakers-glance"
      title="The largest stakers"
      suffix={d ? scopeText(d.scope) : undefined}
      {...state}
      flush
      skeleton="kpis"
      skeletonSize={3}
      reserveHeight={160}
      legend={
        d && (
          <>
            <Key>{scopeLine(d.scope)}</Key>
            <Key>{newcomerText(d.scope)}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && (
        <Tiles columns={3}>
          <Tile label="Delegated by them, HYPE" value={hypeText(d.delegatedHype)} bar={d.shareOfActive !== null && <PartsStrip parts={[{ value: d.shareOfActive, ink: "blue" }, { value: Math.max(0, 1 - d.shareOfActive), ink: "grey" }]} />} lines={[{ label: "Of active stake", value: <Val text={pctText(d.shareOfActive)} reason="The active stake is not read" /> }, { label: "In staking, not delegated", value: hypeText(d.undelegatedHype) }]} />
          <Tile label="Largest address, HYPE" value={<Val text={hypeText(d.largest?.hype)} reason={NOTHING} />} note={d.largest && <Address address={d.largest.address} />} lines={d.largest ? [{ label: `Of the ${countText(d.scope.read)}`, value: <Val text={pctText(d.largest.share)} reason={NOTHING} /> }, { label: "Validators", value: countText(d.largest.validators) }] : undefined} />
          <Tile label={`Ten largest, of the ${countText(d.scope.read)}`} value={<Val text={pctText(top(10))} reason={NOTHING} />} lines={[{ label: "Five largest", value: <Val text={pctText(top(5))} reason={NOTHING} /> }, { label: "Twenty largest", value: <Val text={pctText(top(20))} reason={NOTHING} /> }]} />
        </Tiles>
      )}
    </Panel>
  );
}

type TierFilter = "all" | "diamond" | "platinum" | "other";
export function ListPanel({ block, state }: PanelOf<{ scope: Scope; rows: StakerRow[] }>) {
  const [text, setText] = useState("");
  const [tier, setTier] = useState<TierFilter>("all");
  const pageSize = useViewRows(10, 25);
  const d = block?.data ?? null;
  const query = text.trim().toLowerCase();
  const inTier = (row: StakerRow, one: TierFilter) => one === "all" || (one === "other" ? row.tier !== "diamond" && row.tier !== "platinum" : row.tier === one);
  const count = (one: TierFilter) => (d?.rows ?? []).filter((row) => inTier(row, one)).length;
  const rows = (d?.rows ?? []).filter((row) => inTier(row, tier) && (query === "" || row.address.includes(query)));
  const options = (["all", "diamond", "platinum", "other"] as const).filter((one) => one === "all" || count(one) > 0);
  return (
    <Panel
      id="stakers-list"
      title="One by one"
      suffix={d ? `${countText(rows.length)}${rows.length < d.rows.length ? ` of ${countText(d.rows.length)}` : ""}` : undefined}
      {...state}
      skeletonSize={10}
      legend={
        d && (
          <>
            <Key ink="blue">{`Share of what the ${countText(d.scope.read)} delegate`}</Key>
            <Key>Ranked by what they delegate now. This page reads no label for them</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && (
        <>
          <div data-capture-hide className="mb-3 flex flex-wrap items-center gap-2">
            <PanelSearch value={text} onChange={setText} placeholder="Address" className="max-[760px]:w-full" />
            <PanelSegment label="Staking tier" options={options.map((one) => ({ value: one, label: one === "all" ? "All" : one === "other" ? `Lower ${countText(count(one))}` : `${TIER_LABEL[one]} ${countText(count(one))}` }))} value={tier} onChange={setTier} />
          </div>
          {rows.length > 0 ? <FoldTable caption="The addresses read, by what they delegate" columns={stakerColumns(d.scope.read, true)} rows={rows} rowId={(row) => row.address} under={(row) => underBar(row.share)} pageSize={pageSize} /> : <p className="py-6 text-[13px] leading-5 text-text-secondary">{`None of the ${scopeText(d.scope)} matches. Other stakers are not listed here.`}</p>}
        </>
      )}
    </Panel>
  );
}

export function BackingPanel({ block, state }: PanelOf<Backing>) {
  const pageSize = useViewRows(10, 25);
  const drawing = usePanelShows("chart");
  // In All the drawing stands beside ten rows: its lanes are taller, so no empty band is left under it.
  const beside = usePanelView() === "both";
  const d = block?.data ?? null;
  const lanes = d ? backingLanes(d.rows) : [];
  return (
    <Panel
      id="stakers-backing"
      title="Who backs the validators"
      suffix={d ? `from ${scopeText(d.scope)}` : undefined}
      {...state}
      skeletonSize={10}
      door={SET_DOOR}
      figures={d && <Figs><Fig label="Active validators with more than half of their stake from these addresses" value={`${countText(d.overHalf)} of ${countText(d.active)}`} /></Figs>}
      legend={
        d && (
          <>
            <Key ink="blue">Share of the stake of the validator</Key>
            {drawing && <Key>One dot an active validator, larger with more HYPE from these addresses; the lane is how many of them delegate to it; the tick is the middle share of the lane</Key>}
            <Key>Other addresses delegate to them too: they are not read one by one</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && (
        <MixedBody
          beside="wideTable"
          chart={
            lanes.length > 0 && (
              <>
                <SubHead>Share of their stake from these addresses, by how many of them back each</SubHead>
                <BackingDots lanes={lanes} lane={beside ? Math.max(96, BESIDE_HEIGHT / lanes.length) : 48} />
              </>
            )
          }
          table={<FoldTable caption="What the addresses read delegate to each active validator" columns={backingColumns(true)} rows={d.rows} rowId={(row) => row.validator.address} pageSize={pageSize} under={(row) => underBar(row.shareOfItsStake)} />}
        />
      )}
    </Panel>
  );
}

export function TiersPanel({ block, state, read, under }: PanelOf<{ rows: Tier[] }> & { read: number | null; /** The addresses under every tier, when the list of all stakers is read. */ under: AllStakers["underLowestTier"] | null }) {
  const rows = block?.data?.rows ?? null;
  const all = rows !== null && hasAll(rows);
  const drawing = usePanelShows("chart");
  const split = rows ? tierSplit(rows, under) : null;
  return (
    <Panel
      id="stakers-tiers"
      title="Staking tiers"
      suffix="trading fee discount"
      {...state}
      skeletonSize={6}
      legend={
        rows && (
          <>
            <Key>Thresholds and discounts of Hyperliquid’s documentation, strictly above</Key>
            {split && drawing && <Key>The drawing counts every staker, from the list of a public explorer: an address is not a person</Key>}
            {rows.some((row) => row.known === null) && <Key>{NOT_COUNTED_NOTE}</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {rows &&
        (split ? (
          <MixedBody
            beside="wideTable"
            chart={
              <>
                <SubHead>Who is in each tier, and what they hold, over every staker</SubHead>
                <TierShares rows={split} />
              </>
            }
            table={<FoldTable caption="The staking tiers" columns={tierColumns(read, all)} rows={tierRows(rows, under)} rowId={(row) => row.key} />}
          />
        ) : (
          <FoldTable caption="The staking tiers" columns={tierColumns(read, all)} rows={tierRows(rows, under)} rowId={(row) => row.key} />
        ))}
    </Panel>
  );
}

export function AllPanel({ block, state }: PanelOf<AllStakers>) {
  const d = block?.data ?? null;
  return (
    <Panel
      id="stakers-all"
      title="Every staker"
      {...state}
      reserveHeight={280}
      figures={
        d && (
          <Figs>
            <Fig label="Addresses that delegate" value={countText(d.stakers)} sub={`${hypeText(d.hype)} HYPE`} />
            <Fig label="Mean" value={hypeText(d.meanHype)} sub="HYPE an address" />
            <Fig label="Median" value={hypeText(d.medianHype)} sub="HYPE an address" />
          </Figs>
        )
      }
      legend={
        d && (
          <>
            <Key>{`From a public explorer’s list, written ${stampText(d.writtenAt)}${d.gapWithRegister === null ? "" : `; its total is ${pctText(Math.abs(d.gapWithRegister))} ${d.gapWithRegister < 0 ? "under" : "over"} the register`}`}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && (
        <div data-chart="bar-rows" className="min-w-0">
          <BarRows rows={topBars(d.top)} max={1} heads={{ label: "Addresses", value: "Of all the stake" }} />
        </div>
      )}
    </Panel>
  );
}

/** Do the largest stakers spread their stake? The addresses read, by the number of validators each delegates to. */
export function SpreadPanel({ block, state }: PanelOf<{ scope: Scope; rows: StakerRow[] }>) {
  const d = block?.data ?? null;
  const of = d ? spread(d.rows) : null;
  const one = of?.slots[0];
  return (
    <Panel
      id="stakers-spread"
      title="Validators per address"
      suffix={d ? scopeText(d.scope) : undefined}
      {...state}
      status={d && !of ? "empty" : state.status}
      emptyLabel={NOTHING}
      reserveHeight={280}
      figures={
        of &&
        one && (
          <Figs>
            <Fig label="Delegate to one validator only" value={`${countText(one.addresses)} of ${countText(of.delegating)}`} sub="addresses that delegate" />
            <Fig label="Their part of the HYPE" value={pctText(one.shareOfHype)} sub={`${hypeText(one.hype)} HYPE`} />
          </Figs>
        )
      }
      legend={
        d &&
        of && (
          <>
            <Key>{`${scopeLine(d.scope)}: other stakers are not counted`}</Key>
            {of.none > 0 && <Key>{`${plural(of.none, "address", "addresses")} with nothing delegated ${of.none === 1 ? "is" : "are"} left out`}</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {of && <SpreadCharts of={of} />}
    </Panel>
  );
}

/** Do the larger stakers use more validators? Both figures of each address are columns of the list, so it stands in Charts only. */
export function SizePanel({ block, state }: PanelOf<{ scope: Scope; rows: StakerRow[] }>) {
  const d = block?.data ?? null;
  const lanes = d ? sizeLanes(d.rows) : [];
  const under = sizeUnder(lanes);
  return (
    <Panel
      id="stakers-size"
      title="Do the larger stakers use more validators?"
      suffix={d ? scopeText(d.scope) : undefined}
      {...state}
      status={d && lanes.length === 0 ? "empty" : state.status}
      emptyLabel={NOTHING}
      reserveHeight={280}
      figures={lanes.length > 0 && <Figs>{lanes.map((lane) => <Fig key={lane.id} label={`Median with ${lane.label}`} value={hypeText(lane.medianHype)} sub="HYPE an address" />)}</Figs>}
      legend={
        d &&
        lanes.length > 0 && (
          <>
            <Key ink="blue">One address, at the HYPE it delegates. Each mark is ten times the one before; the tick is the median of the lane</Key>
            <Key>{`The lane is how many validators it uses. ${scopeLine(d.scope)}: other stakers are not counted`}</Key>
            {under > 0 && <Key>{`${plural(under, "address", "addresses")} under 10K HYPE, drawn open at the edge`}</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {lanes.length > 0 && <SizeDots lanes={lanes} />}
    </Panel>
  );
}

export const NEAR_TITLE = "Do stakers stop just over a fee tier?";

/** How many addresses hold just enough for a fee discount, against how many just miss it. Every staker is counted; an address is not a person. */
export function NearPanel({ block, state }: PanelOf<StakerSizes>) {
  const d = block?.data ?? null;
  const facts = d ? sizeFacts(d) : null;
  const drawing = usePanelShows("chart");
  return (
    <Panel
      id="stakers-near"
      title={NEAR_TITLE}
      suffix="every staker"
      {...state}
      reserveHeight={260}
      figures={
        facts && (
          <Figs>
            <Fig label="Just over a tier" value={countText(facts.over)} sub="addresses, up to 10% over" />
            <Fig label="Just under" value={countText(facts.under)} sub="addresses, up to 10% under" />
          </Figs>
        )
      }
      legend={
        d &&
        facts && (
          <>
            {drawing && <Key ink="blue">The step that starts at a tier: just enough for its discount. The scale is even in powers of ten</Key>}
            {drawing && <Key>{`${plural(facts.dust, "address", "addresses")} at 1 HYPE or less ${facts.dust === 1 ? "is" : "are"} not drawn. The 500,000 of Diamond falls inside a step`}</Key>}
            <Key>A tier starts strictly above its amount: exactly the amount counts as just under. These amounts are round numbers too, which people choose for themselves</Key>
            <Key>{`From a public explorer’s list of ${plural(d.stakers, "address", "addresses")}, written ${stampText(d.writtenAt)}: an address is not a person`}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && facts && (
        <MixedBody
          beside="narrowTable"
          chart={<SizeSteps steps={facts.steps} />}
          table={<FoldTable caption="Addresses just under and just over each staking tier" columns={nearColumns} rows={d.near} rowId={(row) => row.key} />}
        />
      )}
    </Panel>
  );
}
