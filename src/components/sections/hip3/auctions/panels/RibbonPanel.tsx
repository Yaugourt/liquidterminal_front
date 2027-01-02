"use client";

import { useMemo, type ReactNode } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip3Auctions } from "@/services/hip3";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pctText, spanText } from "../../shared/labels";
import { FLOOR_HYPE, hypeFigure, REASON, slotHours } from "../labels";
import { nowView } from "../model";
import type { Hip3AuctionsRead } from "../read";

const pick = (answer: Hip3Auctions) => answer.ribbon;
const EXPECTED = ["hyperliquid", "hypedexer", "liquidterminal"] as const;
const share = (part: number, whole: number) => (whole > 0 ? pctText(part / whole) : undefined);
/** `6 Dec 06:00`: the day and the time of an instant; the legend says the times are UTC. */
const stamp = (ms: number) => `${formatUtcDay(ms)} ${formatUtcClock(ms)}`;

/**
 * The deploy auction in five figures: the price at the read and the time left, the last price that cleared, how the last
 * slots ended, and the registrations of the last 30 days. The price is the price at the moment the service read the
 * auction, with that time in the foot: the page runs no clock and ticks nothing. A slot that has ended and whose outcome
 * is not read shows one worded line and no price.
 */
export function RibbonPanel({ read }: { read: Hip3AuctionsRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const answer = read.data;
  const ribbon = answer?.ribbon.data ?? null;
  const now = useMemo(() => (answer ? nowView(answer.current) : null), [answer]);
  const current = answer?.current.data ?? null;
  if (!ribbon || !now) return null;

  const slot = ribbon.slot;
  const slotLines = slot ? [{ label: "Start", value: `${hypeFigure(slot.startGasHype)} HYPE` }, { label: "Floor", value: `${hypeFigure(FLOOR_HYPE)} HYPE` }] : undefined;
  const priceOpen = now.status === "open" && now.price !== null;

  let priceLabel = "Price at the read";
  let priceValue: ReactNode;
  if (priceOpen) priceValue = hypeFigure(now.price as number);
  else if (now.status === "closed" && current?.cleared) {
    priceLabel = "Cleared at";
    priceValue = hypeFigure(current.cleared.priceHype);
  } else if (now.status === "expired") priceValue = "No taker";
  else priceValue = <NoData reason={now.status === "ended_unknown" ? "The slot ended and what became of it is not read yet" : REASON.price} />;

  const timeValue =
    now.status === "open" && now.timeLeftS !== null ? spanText(now.timeLeftS) : now.status === "closed" || now.status === "expired" ? "Ended" : <NoData reason={now.status === "ended_unknown" ? "The slot has ended" : "The time left is not read"} />;
  const closed = ribbon.closed;
  const expired = ribbon.expired;
  const total = closed !== null && expired !== null ? closed + expired : null;
  const last = ribbon.lastCleared;
  const registered = ribbon.registered30d;
  const failed = ribbon.failed30d;
  const hours = slot ? slotHours(slot.durationS) : null;

  const legend = [
    ...(priceOpen ? [{ label: "Price at the read, not live" }] : []),
    { label: "Times in UTC" },
    { label: `Floor ${hypeFigure(FLOOR_HYPE)} HYPE` },
    ...(hours !== null ? [{ label: `Auctions: one every ${hours} hours` }] : []),
    ...(now.line !== null ? [{ label: now.line }] : []),
  ];
  const claim = priceOpen && now.timeLeftS !== null ? `The deploy auction stands at ${hypeFigure(now.price as number)} HYPE at the read, ${spanText(now.timeLeftS)} before its end.` : undefined;

  return (
    <Panel
      id="hip3-auctions-ribbon"
      title="Deploy auction"
      suffix="HYPE"
      flush
      skeleton="kpis"
      skeletonSize={5}
      capture={{ filename: "hip3-auctions-ribbon", claim }}
      legend={<Legend items={legend} />}
      {...state}
    >
      <Ribbon count={5}>
        <RibbonCell
          label={priceLabel}
          value={priceValue}
          split={priceOpen && slot && slot.startGasHype > FLOOR_HYPE ? [{ value: Math.max(0, (now.price as number) - FLOOR_HYPE), tone: "hip3" }, { value: Math.max(0, slot.startGasHype - (now.price as number)), tone: "muted" }] : undefined}
          lines={slotLines}
        />
        <RibbonCell
          label="Time left"
          value={timeValue}
          split={now.status === "open" && now.timeLeftS !== null && slot ? [{ value: now.timeLeftS, tone: "hip3" }, { value: Math.max(0, slot.durationS - now.timeLeftS), tone: "muted" }] : undefined}
          lines={slot ? [{ label: "Started", value: stamp(slot.startsAt) }, { label: "Ends", value: stamp(slot.endsAt) }] : undefined}
        />
        <RibbonCell
          label="Last cleared"
          value={last ? hypeFigure(last.priceHype) : <NoData reason="No slot has cleared in the history the service read" />}
          lines={last ? [{ label: "Ended", value: stamp(last.endedAt) }, ...(ribbon.medianClearedHype !== null ? [{ label: "Median", value: hypeFigure(ribbon.medianClearedHype) }] : [])] : undefined}
        />
        <RibbonCell
          label={total !== null ? `Cleared, last ${formatCount(total)}` : "Cleared"}
          value={closed !== null ? formatCount(closed) : <NoData reason="The past auctions are not read" />}
          split={closed !== null && expired !== null && total ? [{ value: closed, tone: "hip3" }, { value: expired, tone: "muted" }] : undefined}
          lines={
            closed !== null && expired !== null && total
              ? [
                  { label: "Cleared", value: formatCount(closed), share: share(closed, total) },
                  { label: "No taker", value: formatCount(expired), share: share(expired, total) },
                ]
              : undefined
          }
        />
        <RibbonCell
          label="Registered, 30 days"
          value={registered !== null ? formatCount(registered) : <NoData reason="The registrations are not read" />}
          lines={registered !== null && failed !== null ? [{ label: "Registered", value: formatCount(registered) }, { label: "Failed", value: formatCount(failed) }] : undefined}
        />
      </Ribbon>
    </Panel>
  );
}
