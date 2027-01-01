"use client";

import { useState } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatMultiple } from "@/lib/formatters/numberFormatting";
import type { PfWindow, PriorityFeesOverview } from "@/services/priority-fees";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { absentSlots, absentWords, countText, hypeText, payersOff, payerSplit, shareText, usdText } from "../model";
import { WINDOW_OPTIONS, type PfRead, type PfWindowKey } from "../read";

const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: PfWindow) => data.fills === 0;
const share = (part: number, whole: number | null) =>
  whole !== null && whole > 0 ? part / whole : null;

/** The span a gossip figure covers, written as read: "18:12 to 19:09 UTC" or "17 Dec 19:15 to 18 Dec 19:12 UTC". */
export function spanWords(from: number, to: number): string {
  const sameDay =
    new Date(from).toISOString().slice(0, 10) ===
    new Date(to).toISOString().slice(0, 10);
  return sameDay
    ? `${formatUtcClock(from)} to ${formatUtcClock(to)} UTC`
    : `${formatUtcDay(from)} ${formatUtcClock(from)} to ${formatUtcDay(to)} ${formatUtcClock(to)} UTC`;
}

/**
 * Priority at a glance: the order priority of the window (burned, fills, payers, concentration, largest fill) and, apart,
 * the gossip burn of the auctions read, which cover 24 hours at most and do not follow the switch: the cell says since
 * when. The window switch reads nothing: both windows are in the answer. A figure the back
 * could not read is an en dash with its reason, never 0. While the ranking of payers is switched off, the concentration gives
 * its cell to what one address pays on average, from the window itself. The median of a day and the payer ranking live in their panels.
 */
export function GlancePanel({ read }: { read: PfRead }) {
  const [win, setWin] = useState<PfWindowKey>("24h");
  const pick = (answer: PriorityFeesOverview) =>
    win === "24h" ? answer.window24h : answer.window7d;
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data;
  const w = data ? pick(data).data : null;
  const payers = data
    ? win === "24h"
      ? data.payers24h.data
      : data.payers7d.data
    : null;
  const gossip = data?.gossipCycles.data ?? null;
  const absent = data ? absentSlots(data) : [];
  if (!w) return null;

  const split = payers ? payerSplit(payers.rows, w.hype) : null;
  const usd = w.hypeUsd === null ? null : w.hype * w.hypeUsd;
  const hours = win === "24h" ? 24 : 168;
  const fillShare = w.allFills === null ? null : share(w.fills, w.allFills);
  const traderShare =
    w.allTraders === null ? null : share(w.payers, w.allTraders);
  const claim = `${hypeText(w.hype)} HYPE was burned as order priority in ${win}, paid by ${countText(w.payers)} addresses.`;

  // Three cells a row on a desktop (two ribbons), two a row on a phone (one ribbon: three rows of two).
  const firstCells = (
    <>
      <RibbonCell
        label="Burned, order priority, HYPE"
        value={hypeText(w.hype)}
        lines={[
          {
            label: "Dollars, est.",
            value:
              usd === null ? (
                <NoData reason="No HYPE price in this read" />
              ) : (
                usdText(usd)
              ),
          },
          {
            label: win === "24h" ? "Mean per hour" : "Mean per day",
            value: hypeText(win === "24h" ? w.hype / hours : w.hype / 7),
          },
        ]}
      />
      <RibbonCell
        label="Fills paying priority"
        value={countText(w.fills)}
        split={
          fillShare === null || w.allFills === null
            ? undefined
            : [
                { value: w.fills, tone: "hip3" },
                { value: Math.max(0, w.allFills - w.fills), tone: "muted" },
              ]
        }
        lines={[
          {
            label: "Of all fills",
            value:
              fillShare === null ? (
                <NoData reason="All fills were not read" />
              ) : (
                shareText(fillShare)
              ),
          },
          {
            label: "All fills",
            value:
              w.allFills === null ? (
                <NoData reason="All fills were not read" />
              ) : (
                countText(w.allFills)
              ),
          },
        ]}
      />
      <RibbonCell
        label="Payers"
        value={countText(w.payers)}
        lines={[
          {
            label: "Of traders",
            value:
              traderShare === null ? (
                <NoData reason="All traders were not read" />
              ) : (
                shareText(traderShare)
              ),
          },
          {
            label: "Traders",
            value:
              w.allTraders === null ? (
                <NoData reason="All traders were not read" />
              ) : (
                countText(w.allTraders)
              ),
          },
        ]}
      />
    </>
  );
  const concentration =
    payersOff(data) && w.payers > 0 ? (
      <RibbonCell
        label="Mean per payer, HYPE"
        value={hypeText(w.hype / w.payers)}
        lines={[
          {
            label: "Dollars, est.",
            value:
              usd === null ? (
                <NoData reason="No HYPE price in this read" />
              ) : (
                usdText(usd / w.payers)
              ),
          },
          {
            label: "Paid fills per payer",
            value: countText(Math.round(w.fills / w.payers)),
          },
        ]}
      />
    ) : (
      <RibbonCell
        label="Top 10 payers"
        value={
          split?.top10Share == null ? (
            <NoData reason="The ranking was not read" />
          ) : (
            shareText(split.top10Share)
          )
        }
        split={
          split && w.hype > 0
            ? [
                { value: split.first + split.next, tone: "hip3" },
                { value: split.rest + split.others, tone: "muted" },
              ]
            : undefined
        }
        lines={[
          {
            label: "Top payer",
            value:
              split?.firstShare == null ? (
                <NoData reason="The ranking was not read" />
              ) : (
                shareText(split.firstShare)
              ),
          },
          {
            label: "100th payer, HYPE",
            value:
              split?.hundredth == null ? (
                <NoData reason="Fewer than 100 payers read" />
              ) : (
                hypeText(split.hundredth)
              ),
          },
        ]}
      />
    );
  const secondCells = (
    <>
      {concentration}
      <RibbonCell
        label="Largest fill, HYPE"
        value={
          w.largestFill === null ? (
            <NoData reason="Not served for this window" />
          ) : (
            hypeText(w.largestFill)
          )
        }
        lines={[
          {
            label: "Mean per fill",
            value:
              w.meanPerFill === null ? (
                <NoData reason="Not served for this window" />
              ) : (
                hypeText(w.meanPerFill)
              ),
          },
          {
            label: "Over the mean",
            value:
              w.largestFill === null || w.meanPerFill === null ? (
                <NoData reason="Not served for this window" />
              ) : (
                formatMultiple(w.largestFill, w.meanPerFill)
              ),
          },
        ]}
      />
      <RibbonCell
        label="Gossip burned in 24h at most, HYPE"
        value={
          gossip === null ? (
            <NoData reason="The gossip auctions were not read" />
          ) : (
            hypeText(gossip.burned)
          )
        }
        lines={
          gossip === null
            ? []
            : [
                {
                  // The image has no legend: the slots counted are said in the cell when one is missing.
                  label:
                    absent.length > 0
                      ? `Auctions, slots\u00a0${gossip.bySlot.map((row) => row.slot).join(",\u00a0")}`
                      : "Auctions over",
                  value:
                    gossip.unpriced > 0
                      ? `${countText(gossip.auctions)}, ${countText(gossip.unpriced)} unpriced`
                      : countText(gossip.auctions),
                },
                {
                  label: "Since, UTC",
                  value: (
                    <span
                      title={spanWords(gossip.from, gossip.to)}
                    >{`${formatUtcDay(gossip.from)} ${formatUtcClock(gossip.from)}`}</span>
                  ),
                },
              ]
        }
      />
    </>
  );

  return (
    <Panel
      id="pf-glance"
      title="Priority at a glance"
      suffix={phone ? undefined : win === "24h" ? "last 24 hours" : "last 7 days"}
      control={
        <PanelSegment
          label="Window"
          options={WINDOW_OPTIONS}
          value={win}
          onChange={setWin}
        />
      }
      flush
      skeleton="kpis"
      skeletonSize={6}
      emptyLabel="No fill paid a priority fee in the window"
      capture={{ filename: `priority-at-a-glance-${win}`, claim }}
      legend={
        <Legend
          items={[
            { label: "Filled orders counted" },
            { label: "Resting-order fees: to verify" },
            {
              label:
                "Gossip: its own window, whatever the one chosen; never added",
            },
            ...absentWords(absent).map((words) => ({
              label: `Gossip, ${words.toLowerCase()}`,
            })),
            ...(gossip && gossip.unpriced > 0
              ? [
                  {
                    label:
                      "Unpriced: no known price, so the gossip burn is a floor",
                  },
                ]
              : []),
            { label: "Burned, per the Hyperliquid docs" },
          ]}
        />
      }
      {...state}
    >
      {phone ? (
        <Ribbon count={6}>
          {firstCells}
          {secondCells}
        </Ribbon>
      ) : (
        <>
          <Ribbon count={3}>{firstCells}</Ribbon>
          <div className="border-t border-border-subtle">
            <Ribbon count={3}>{secondCells}</Ribbon>
          </div>
        </>
      )}
    </Panel>
  );
}
