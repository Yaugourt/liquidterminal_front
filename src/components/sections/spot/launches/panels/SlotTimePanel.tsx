"use client";

import { memo, useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { DotKey, DotRows, TickKey, type DotLane } from "@/components/socle/charts/DotRows";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotLaunches } from "@/services/spot";
import { spanText } from "../../../hip4/settled/labels";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { FillHeight } from "../../shared/FillHeight";
import { hypeAmount } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { slotTimes, type SlotSale, type SlotTimes } from "../charts-model";
import { saleName } from "../cells";
import { minuteText, paidText } from "../model";
import type { SpotLaunchesRead } from "../read";

const pick = (answer: SpotLaunches) => answer.sales;
const EXPECTED = ["liquidterminal"] as const;
/** Under this many sales there is no habit to show. */
const MIN_SALES = 5;
/** The scale of the drawing (20 px above the lanes, 24 under) and the least a lane takes. */
const FRAME = 44;
const LANE_MIN = 40;
/** The length of a slot when the block of the slots is not read. */
const SLOT_HOURS = 31;

/** `Q3 25`, the name of a lane. */
const quarterName = (at: number) => `Q${Math.floor(new Date(at).getUTCMonth() / 3) + 1} ${String(new Date(at).getUTCFullYear()).slice(2)}`;
const hoursText = (hours: number) => `${hours.toFixed(1)}h`;
const axisHours = (hours: number) => `${Math.round(hours)}h`;
const salesText = (count: number) => `${formatCount(count)} ${count === 1 ? "sale" : "sales"}`;
const saleId = ({ sale }: SlotSale) => `${sale.at}:${sale.token?.index ?? sale.deployer}`;

function Dots({ times, slotHours, height }: { times: SlotTimes; slotHours: number; height: number }) {
  const phone = useIsPhone();
  const { lanes, byId } = useMemo(
    () => ({
      byId: new Map(times.quarters.flatMap((quarter) => quarter.sales.map((one) => [saleId(one), one] as const))),
      lanes: times.quarters.map((quarter): DotLane => ({
        id: String(quarter.quarter),
        label: quarterName(quarter.quarter),
        sub: phone ? formatCount(quarter.sales.length) : salesText(quarter.sales.length),
        points: quarter.sales.map((one) => ({ id: saleId(one), value: one.hours, tone: one.falling === false ? "quiet" : "accent", radius: 3.5 })),
        mark: quarter.median,
        value: quarter.median === null ? "none" : hoursText(quarter.median),
      })),
    }),
    [times, phone]
  );
  const words = (id: string) => {
    const one = byId.get(id);
    return one ? saleName(one.sale.token, one.sale.tokenReason) : "";
  };
  return (
    <DotRows
      lanes={lanes}
      domain={[0, slotHours]}
      formatTick={axisHours}
      labelWidth={phone ? 76 : 116}
      valueWidth={48}
      valueHead="Median"
      laneHeight={Math.max(LANE_MIN, Math.floor((height - FRAME) / times.quarters.length))}
      label="Hours from the start of its slot to each sale in HYPE, by quarter"
      describe={(lane, point) => `${words(point.id)}, ${lane.label}: sold ${hoursText(point.value)} into its slot, median ${lane.value}`}
      tip={(_lane, point) => {
        const one = byId.get(point.id);
        if (!one) return null;
        const start = one.sale.slot?.startHype ?? null;
        return (
          <>
            <TipTitle>{`${minuteText(one.sale.at)} UTC`}</TipTitle>
            <TipLine>{words(point.id)}</TipLine>
            <TipLine>
              <TipFigure label="Sold after, computed" value={spanText(one.sale.slot?.soldAfterMs ?? 0)} />
            </TipLine>
            <TipLine>
              <TipFigure label="Paid" value={paidText(one.sale.paid, one.sale.currency)} />
              {start !== null && <TipFigure label="Slot start" value={`${hypeAmount(start)} HYPE`} />}
            </TipLine>
          </>
        );
      }}
    />
  );
}

/** One dot per sale, a lane per quarter: do buyers buy early, or wait for the price to fall? */
export const SlotTimePanel = memo(function SlotTimePanel({ read }: { read: SpotLaunchesRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => !data.rows.some((row) => row.slot !== null && !row.slot.offRule) });
  const block = read.data?.sales ?? null;
  const data = block?.data ?? null;
  const floor = read.data?.slots.data?.floorHype ?? read.data?.paid.data?.floorHype ?? null;
  const slotMs = read.data?.slots.data?.slotMs ?? null;
  const slotHours = slotMs === null ? SLOT_HOURS : slotMs / 3_600_000;
  const times = useMemo(() => (data ? slotTimes(data.rows, floor) : null), [data, floor]);
  const note = block ? blockNote(block) : null;
  const enough = times !== null && times.drawn >= MIN_SALES;
  const height = FRAME + Math.max(1, times?.quarters.length ?? 1) * LANE_MIN;
  const claim =
    times && enough && times.falling.median !== null
      ? `Half of the ${formatCount(times.falling.sales)} sales whose slot opened above the floor came after ${hoursText(times.falling.median)} of a ${axisHours(slotHours)} slot.`
      : undefined;

  return (
    <Panel
      id="spot-launches-slot-time"
      title="Time into the slot"
      suffix="sales in HYPE"
      capture={{ filename: "spot-time-into-slot", claim }}
      figures={
        times &&
        enough && (
          <Figures>
            {times.falling.median !== null && <Figure label="Price falling" value={hoursText(times.falling.median)} sub={`median of ${salesText(times.falling.sales)}`} />}
            {times.atFloor.median !== null && <Figure label="Opened at the floor" size="sm" value={hoursText(times.atFloor.median)} sub={`median of ${salesText(times.atFloor.sales)}`} />}
          </Figures>
        )
      }
      legend={
        times && (
          <Legend className="!whitespace-normal">
            <DotKey tone="accent">{floor === null ? "A sale" : "Slot opened above the floor"}</DotKey>
            {floor !== null && <DotKey tone="quiet">{`Opened at the floor of ${hypeAmount(floor)} HYPE: nothing to wait for`}</DotKey>}
            <TickKey>{floor === null ? "Median of the quarter" : "Median, price falling"}</TickKey>
            <span>{`Hours from the start of a ${axisHours(slotHours)} slot, computed by the rule`}</span>
            {times.offRule > 0 && <span>{`Left out, off the rule: ${salesText(times.offRule)}`}</span>}
            {times.noSlot > 0 && <span>{`Left out, no slot computed: ${salesText(times.noSlot)}`}</span>}
            {note && <span>{note}</span>}
          </Legend>
        )
      }
      skeleton="block"
      reserveHeight={FRAME + 7 * LANE_MIN}
      emptyLabel="No sale with a slot"
      {...state}
    >
      {times &&
        (enough ? (
          <FillHeight min={height} image={height}>
            {(room) => <Dots times={times} slotHours={slotHours} height={room} />}
          </FillHeight>
        ) : (
          <p className="text-[13px] leading-5 text-text-secondary">{`Too few sales to compare: ${formatCount(times.drawn)}.`}</p>
        ))}
    </Panel>
  );
});
