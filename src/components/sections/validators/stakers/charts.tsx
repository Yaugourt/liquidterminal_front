"use client";

import { Bars } from "@/components/socle/charts/Bars";
import { DotRows, type DotLane } from "@/components/socle/charts/DotRows";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import { nameText, SubHead } from "../shared/bits";
import type { TierSplit } from "../shared/charts-model";
import { countText, hypeText, pctText, plural, roundHypeText } from "../shared/format";
import { INK, type InkId } from "../shared/ink";
import type { BackingLane, SizeFacts, SizeLane, Spread } from "./charts-model";

const percent = (share: number) => `${Math.round(share * 100)}%`;
/** What is not zero is never written "0%". */
const share = (value: number) => (value > 0 && value < 0.005 ? "<1%" : percent(value));

/** Two bar charts on the same slots, never one with two axes: how many addresses use 1, 2, 3... validators, and how much of the HYPE is theirs. */
export function SpreadCharts({ of }: { of: Spread }) {
  const last = of.slots.length - 1;
  const word = (index: number) => `${of.slots[index].validators}${index === last ? "+" : ""}`;
  const tip = (index: number) => {
    const slot = of.slots[index];
    return (
      <>
        <TipTitle>{`${word(index)} ${index === 0 ? "validator" : "validators"}`}</TipTitle>
        <TipLine>
          <TipFigure label="Addresses" value={countText(slot.addresses)} />
          <TipFigure label="HYPE" value={hypeText(slot.hype)} />
          <TipFigure label="Of their HYPE" value={pctText(slot.shareOfHype)} />
        </TipLine>
      </>
    );
  };
  return (
    <div className="grid min-h-0 flex-1 gap-x-8 gap-y-4 min-[561px]:grid-cols-2">
      {(["addresses", "hype"] as const).map((id) => (
        <div key={id} className="flex min-h-0 min-w-0 flex-col">
          <SubHead>{id === "addresses" ? "Addresses, by the validators they use" : "Share of their HYPE, on the same slots"}</SubHead>
          <ChartFill height={200}>
            {(height) => (
              <Bars
                bars={of.slots.map((slot) => ({ key: String(slot.validators), value: id === "addresses" ? slot.addresses : slot.shareOfHype }))}
                label={id === "addresses" ? "Addresses that delegate to each number of validators" : "Share of the HYPE delegated by the addresses that use each number of validators"}
                axisText={id === "addresses" ? countText : percent}
                valueText={id === "addresses" ? countText : share}
                slotText={word}
                // Counted back from the last slot, so "8+", often the tallest, keeps its word.
                from="end"
                whole={id === "addresses"}
                height={height}
                tip={tip}
              />
            )}
          </ChartFill>
        </div>
      ))}
    </div>
  );
}

const TIER_TRACKS = "72px minmax(0,1fr) minmax(0,1fr)";
const TIER_INK: Record<"addresses" | "hype", InkId> = { addresses: "grey", hype: "blue" };

/** One line a tier: its part of the addresses and its part of the HYPE, on one scale from 0 to 100%. Every figure is written. */
export function TierShares({ rows }: { rows: readonly TierSplit[] }) {
  return (
    <ChartFill height={32 + rows.length * 30}>
      {(height) => (
        <div data-chart="tier-shares" style={{ height }} className="flex min-w-0 flex-col text-[13px] leading-5">
          <p aria-hidden style={{ gridTemplateColumns: TIER_TRACKS }} className="grid gap-x-4 pb-1 text-[12px] leading-4 text-text-secondary">
            <span>Tier</span>
            <span>Share of addresses</span>
            <span>Share of HYPE</span>
          </p>
          <ul className="flex min-h-0 flex-1 flex-col">
            {rows.map((row) => (
              <li key={row.key} title={`${row.label}: ${plural(row.addresses, "address", "addresses")}, ${hypeText(row.hype)} HYPE`} style={{ gridTemplateColumns: TIER_TRACKS }} className="grid min-h-[30px] flex-1 items-center gap-x-4 border-t border-border-subtle">
                <span>{row.label}</span>
                {(["addresses", "hype"] as const).map((id) => {
                  const value = id === "addresses" ? row.shareOfAddresses : row.shareOfHype;
                  return (
                    <span key={id} className="flex min-w-0 items-center gap-2">
                      <span aria-hidden className="h-2.5 min-w-0 flex-1">
                        {value > 0 && <i style={{ width: `${value * 100}%` }} className={`block h-full min-w-0.5 rounded-[1px] ${INK[TIER_INK[id]].bg}`} />}
                      </span>
                      <span className="mono w-12 shrink-0 text-right">
                        <span className="sr-only">{id === "addresses" ? "of addresses " : "of HYPE "}</span>
                        {share(value)}
                      </span>
                    </span>
                  );
                })}
              </li>
            ))}
          </ul>
        </div>
      )}
    </ChartFill>
  );
}

const HEAD_AND_FOOT = 44;

/** One dot an active validator: how much of its stake is from the addresses read (across), by how many of them back it (the lane). */
export function BackingDots({ lanes, lane: laneOwn = 48 }: { lanes: readonly BackingLane[]; /** Height of a lane where the board does not set one. */ lane?: number }) {
  const most = Math.max(1, ...lanes.flatMap((lane) => lane.rows.map((row) => row.hype)));
  const rows = new Map(lanes.flatMap((lane) => lane.rows.map((row) => [row.validator.address, row] as const)));
  const drawn: DotLane[] = lanes.map((lane) => ({
    id: lane.id,
    label: lane.label,
    points: lane.rows.map((row) => ({ id: row.validator.address, value: row.shareOfItsStake, tone: "accent", radius: 3 + 6 * Math.sqrt(row.hype / most) })),
    mark: lane.median,
    value: countText(lane.rows.length),
  }));
  return (
    <ChartFill height={HEAD_AND_FOOT + lanes.length * laneOwn}>
      {(height) => (
        <DotRows
          lanes={drawn}
          domain={[0, 1]}
          formatTick={percent}
          labelWidth={72}
          valueWidth={72}
          valueHead="Validators"
          laneHeight={Math.floor((height - HEAD_AND_FOOT) / lanes.length)}
          label="Active validators by the share of their stake from the addresses read, one lane by the number of those addresses"
          describe={(_, point) => {
            const row = rows.get(point.id);
            return row ? `${nameText(row.validator)}, ${pctText(row.shareOfItsStake)} of its stake from ${plural(row.addresses, "address", "addresses")}` : "";
          }}
          tip={(_, point) => {
            const row = rows.get(point.id);
            return (
              row && (
                <>
                  <TipTitle>{nameText(row.validator)}</TipTitle>
                  <TipLine>
                    <TipFigure label="Of its stake" value={pctText(row.shareOfItsStake)} />
                    <TipFigure label="From them, HYPE" value={hypeText(row.hype)} />
                    <TipFigure label="Addresses" value={countText(row.addresses)} />
                  </TipLine>
                </>
              )
            );
          }}
        />
      )}
    </ChartFill>
  );
}

/** The scale of `SizeDots`, in powers of ten: 10,000 HYPE (over it an address is in the Gold tier) to one billion. */
const [SIZE_LOW, SIZE_HIGH] = [4, 9];
export const sizeUnder = (lanes: readonly SizeLane[]) => lanes.reduce((sum, lane) => sum + lane.rows.filter((row) => Math.log10(row.hype) < SIZE_LOW).length, 0);

/** One dot an address: what it delegates (across, in powers of ten), by how many validators it uses (the lane). */
export function SizeDots({ lanes }: { lanes: readonly SizeLane[] }) {
  const rows = new Map(lanes.flatMap((lane) => lane.rows.map((row) => [row.address, row] as const)));
  const drawn: DotLane[] = lanes.map((lane) => ({
    id: lane.id,
    label: lane.label,
    points: lane.rows.map((row) => ({ id: row.address, value: Math.log10(row.hype), tone: "accent" })),
    mark: Math.log10(lane.medianHype),
    value: countText(lane.rows.length),
  }));
  return (
    <ChartFill height={HEAD_AND_FOOT + lanes.length * 64}>
      {(height) => (
        <DotRows
          lanes={drawn}
          domain={[SIZE_LOW, SIZE_HIGH]}
          // Only whole powers of ten are written: between two of them the scale is not even.
          formatTick={(value) => (Number.isInteger(value) ? ["10K", "100K", "1M", "10M", "100M", "1B"][value - SIZE_LOW] : "")}
          labelWidth={72}
          valueWidth={72}
          valueHead="Addresses"
          laneHeight={Math.floor((height - HEAD_AND_FOOT) / lanes.length)}
          label="The addresses read by the HYPE they delegate, one lane by the number of validators they use"
          describe={(_, point) => {
            const row = rows.get(point.id);
            return row ? `${truncateAddress(row.address)}, ${hypeText(row.hype)} HYPE over ${plural(row.validators, "validator")}` : "";
          }}
          tip={(_, point) => {
            const row = rows.get(point.id);
            return (
              row && (
                <>
                  <TipTitle>{truncateAddress(row.address)}</TipTitle>
                  <TipLine>
                    <TipFigure label="Delegated, HYPE" value={hypeText(row.hype)} />
                    <TipFigure label="Validators" value={countText(row.validators)} />
                  </TipLine>
                </>
              )
            );
          }}
        />
      )}
    </ChartFill>
  );
}

/** Every staker by what it delegates, ten steps for each power of ten. The step that starts at a tier stands out. */
export function SizeSteps({ steps }: { steps: SizeFacts["steps"] }) {
  return (
    <ChartFill height={240}>
      {(height) => (
        <Bars
          bars={steps.map((step) => ({ key: String(step.fromHype), value: step.addresses, parts: [{ value: step.addresses, className: INK[step.tier ? "blue" : "grey"].fill }] }))}
          label="Addresses by the HYPE they delegate, on even steps of ten for each power of ten"
          axisText={countText}
          slotText={(index) => roundHypeText(steps[index].fromHype)}
          // Every tenth step starts at a power of ten: 1, 10, 100...
          minEvery={10}
          from="start"
          whole
          height={height}
          marks={steps.flatMap((step, index) => (step.tier ? [{ index, text: step.tier }] : []))}
          tip={(index) => {
            const { fromHype, toHype, addresses, hype, tier } = steps[index];
            return (
              <>
                <TipTitle>{`Over ${roundHypeText(fromHype)}${toHype === null ? "" : `, up to ${roundHypeText(toHype)}`} HYPE${tier ? `: just enough for ${tier}` : ""}`}</TipTitle>
                <TipLine>
                  <TipFigure label="Addresses" value={countText(addresses)} />
                  <TipFigure label="Their HYPE" value={hypeText(hype)} />
                </TipLine>
              </>
            );
          }}
        />
      )}
    </ChartFill>
  );
}
