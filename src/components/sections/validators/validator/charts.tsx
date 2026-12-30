"use client";

import { Bars } from "@/components/socle/charts/Bars";
import { DotRows } from "@/components/socle/charts/DotRows";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { SetRow } from "@/services/validators";
import { nameText, SubHead } from "../shared/bits";
import { countText, hypeText, pctText, plural, STATUS_LABEL } from "../shared/format";
import { BarRows, type BarRow } from "../shared/HeadFigures";
import { commissionSlots, type Measure, type OriginPart } from "./charts-model";

const SHARE = (hype: number, value: number) => (value < 0.0001 && hype > 0 ? "<0.01%" : pctText(value));

export function originLabel(part: OriginPart): string {
  if (part.kind === "own") return "Its own address";
  if (part.kind === "address") return truncateAddress(part.address as string);
  if (part.kind === "otherKnown") return plural(part.addresses as number, "other address read", "other addresses read");
  return "Not read";
}

/** The parts of its stake as bars on the scale of the whole. */
export const originBars = (parts: readonly OriginPart[]): BarRow[] =>
  parts.map((part) => ({
    id: part.id,
    label: originLabel(part),
    parts: [{ value: part.share, ink: part.kind === "own" ? "indigo" : part.kind === "notRead" ? "grey" : "blue", estimated: part.kind === "notRead" }],
    value: SHARE(part.hype, part.share),
    more: part.shareOfTheirs === null ? "" : SHARE(part.hype, part.shareOfTheirs),
  }));

export function OriginBars({ parts }: { parts: readonly OriginPart[] }) {
  return (
    <div data-chart="bar-rows" className="min-w-0">
      <BarRows rows={originBars(parts)} max={1} heads={{ label: "From", value: "Of its stake", more: "Of theirs" }} />
    </div>
  );
}

/** Every registered validator by its stake, in rank order; this one is marked, and the last of the active group. */
export function StandingBars({ rows, address, lastActiveRank }: { rows: readonly SetRow[]; address: string; lastActiveRank: number | null }) {
  const sorted = [...rows].sort((a, b) => a.rank - b.rank);
  const self = sorted.findIndex((row) => row.validator.address === address);
  const edge = sorted.findIndex((row) => row.rank === lastActiveRank);
  return (
    <ChartFill height={240}>
      {(height) => (
        <Bars
          bars={sorted.map((row, index) => ({ key: row.validator.address, value: row.hype, parts: [{ value: row.hype, className: index === self ? "fill-text-primary" : row.status === "active" ? "fill-series-1" : "fill-series-5" }] }))}
          label="Stake of every registered validator, by rank"
          axisText={hypeText}
          slotText={(index) => String(sorted[index].rank)}
          marks={[...(self >= 0 ? [{ index: self, text: "This one" }] : []), ...(edge >= 0 && edge !== self ? [{ index: edge, text: "Edge" }] : [])]}
          from="start"
          height={height}
          tip={(index) => {
            const row = sorted[index];
            return (
              <>
                <TipTitle>{`${row.rank}. ${nameText(row.validator)}`}</TipTitle>
                <TipLine>
                  <TipFigure label="Stake" value={hypeText(row.hype)} />
                  <TipFigure label="Status" value={STATUS_LABEL[row.status]} />
                </TipLine>
              </>
            );
          }}
        />
      )}
    </ChartFill>
  );
}

export const MEASURE_LABEL: Record<Measure["id"], string> = { commission: "Commission", rate: "Net reward rate, 24h", uptime: "Uptime, 30d" };

/** One dot an active validator on the scale of the group, the one of the page larger and in the accent colour. */
function Dots({ of, address }: { of: Measure; address: string }) {
  const text = pctText;
  const values = [of.lowest, of.highest, ...(of.own === null ? [] : [of.own])];
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const pad = (high - low) * 0.05 || Math.abs(high) * 0.001 || 0.001;
  // An uptime has no room above the whole.
  const domain: [number, number] = [low - pad, of.id === "uptime" ? Math.min(1 + pad / 4, high + pad) : high + pad];
  const rows = new Map(of.group.map((one) => [one.row.validator.address, one.row]));
  const mine = of.group.some((one) => one.row.validator.address === address);
  return (
    <ChartFill height={120}>
      {(height) => (
        <DotRows
          lanes={[
            {
              id: of.id,
              label: "",
              // The one of the page is last, so it is placed with the others and drawn over them.
              points: [...of.group].sort((a, b) => Number(a.row.validator.address === address) - Number(b.row.validator.address === address)).map((one) => ({ id: one.row.validator.address, value: one.value, tone: one.row.validator.address === address ? "accent" : "quiet", radius: one.row.validator.address === address ? 7 : 4 })),
              mark: of.median,
              value: of.own === null ? "none" : text(of.own),
            },
          ]}
          domain={domain}
          formatTick={(value) => `${(value * 100).toFixed(2)}%`}
          labelWidth={0}
          valueWidth={56}
          valueHead={mine ? "This one" : "This one has"}
          laneHeight={height - 44}
          label={`${MEASURE_LABEL[of.id]}, one dot an active validator`}
          describe={(_, point) => {
            const row = rows.get(point.id);
            return row ? `${nameText(row.validator)}, ${text(point.value)}` : "";
          }}
          tip={(_, point) => {
            const row = rows.get(point.id);
            return (
              row && (
                <>
                  <TipTitle>{nameText(row.validator)}</TipTitle>
                  <TipLine>
                    <TipFigure label={MEASURE_LABEL[of.id]} value={text(point.value)} />
                    <TipFigure label="Stake" value={hypeText(row.hype)} />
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

/** How many active validators ask each commission, the slot of the page's validator marked. */
function Commissions({ of }: { of: Measure }) {
  const slots = commissionSlots(of);
  const own = slots.findIndex((slot) => slot.own);
  return (
    <ChartFill height={120}>
      {(height) => (
        <Bars
          bars={slots.map((slot) => ({ key: String(slot.commission), value: slot.validators, parts: [{ value: slot.validators, className: slot.own ? "fill-text-primary" : "fill-series-1" }] }))}
          label="Active validators by the commission they ask"
          axisText={countText}
          valueText={countText}
          slotText={(index) => `${Number((slots[index].commission * 100).toFixed(2))}%`}
          marks={own >= 0 ? [{ index: own, text: "This one" }] : []}
          whole
          from="start"
          height={height}
          tip={(index) => (
            <>
              <TipTitle>{`Commission ${pctText(slots[index].commission)}`}</TipTitle>
              <TipLine>
                <TipFigure label="Active validators" value={countText(slots[index].validators)} />
              </TipLine>
            </>
          )}
        />
      )}
    </ChartFill>
  );
}

export function GroupCharts({ measures, address }: { measures: readonly Measure[]; address: string }) {
  return (
    <div className="grid min-w-0 gap-x-8 gap-y-5 min-[1181px]:grid-cols-3">
      {measures.map((of) => (
        <div key={of.id} className="flex min-h-0 min-w-0 flex-col">
          <SubHead>{of.id === "commission" ? "Active validators by commission" : MEASURE_LABEL[of.id]}</SubHead>
          {of.id === "commission" ? <Commissions of={of} /> : <Dots of={of} address={address} />}
        </div>
      ))}
    </div>
  );
}
