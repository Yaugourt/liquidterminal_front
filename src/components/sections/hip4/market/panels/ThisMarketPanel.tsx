"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell, type RibbonLine } from "@/components/socle/Ribbon";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4MarketHead, Hip4MarketPage, Hip4MarketResult } from "@/services/hip4";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { priceFigure, spanText } from "../../settled/labels";
import { Words } from "../../shared/cells";
import { hip4Door } from "../../shared/doors";
import { collateralText, contractsText } from "../../shared/labels";
import { useNow } from "../hooks";
import { closeKeyShort, countdownText, deadlineKeyText, fullDay, marketNumber, resultWord, STATE_TEXT, WHY } from "../labels";

const pick = (page: Hip4MarketPage) => page.head;
const EXPECTED = ["hyperliquid"] as const;

/** A line of words only: the reason of a dash, or what completes a figure. */
const words = (label: string): RibbonLine => ({ label, value: "" });

const rankLine = (rank: number | null, open: number | null): RibbonLine[] => (rank === null || open === null ? [] : [{ label: "Rank", value: `${formatCount(rank)} of ${formatCount(open)}` }]);

/** A moment as a head figure and the lines under it: the day, then its year and time of day. */
function momentCell(label: string, at: number, lines: readonly RibbonLine[]) {
  return (
    <RibbonCell
      label={label}
      value={formatUtcDay(at)}
      // One line of words: a value set in its own column would leave the cell on a phone.
      lines={[words(`${new Date(at).getUTCFullYear()}, ${formatUtcClock(at)} UTC`), ...lines]}
    />
  );
}

/** When the market closes: the time left while it is live, counted on the visitor's clock; the date once it has passed. */
function ClosesCell({ head, now }: { head: Hip4MarketHead; now: number | null }) {
  const { closesAt, closesKey, state } = head;
  const key = closesKey === null ? [] : [words(`its ${closeKeyShort(closesKey)}`)];
  if (closesAt === null) return <RibbonCell label="Closes" value={<NoData reason={WHY.closes.reason} />} lines={[words(WHY.closes.words)]} />;
  if (state !== "live") return momentCell("Closed", closesAt, key);
  const left = now === null ? null : closesAt - now;
  return (
    <RibbonCell
      label="Closes in"
      value={<span data-countdown>{left === null ? formatUtcDay(closesAt) : left <= 0 ? <Words>Now</Words> : countdownText(left)}</span>}
      lines={[words(`${fullDay(closesAt)}, ${formatUtcClock(closesAt)} UTC`), ...key]}
    />
  );
}

function DeadlineCell({ head }: { head: Hip4MarketHead }) {
  const { deadline } = head;
  if (!deadline) return <RibbonCell label="Deadline" value={<NoData reason={WHY.deadline.reason} />} lines={[words(WHY.deadline.words)]} />;
  return momentCell("Deadline", deadline.at, [words(deadlineKeyText(deadline.key))]);
}

/** The cells of an open market, live or awaiting its result. */
function openCells(head: Hip4MarketHead, now: number | null) {
  return (
    <Ribbon count={4}>
      <ClosesCell head={head} now={now} />
      <RibbonCell
        label="Contracts, 24h"
        value={head.contracts24h === null ? <NoData reason={WHY.contracts.reason} /> : contractsText(head.contracts24h)}
        lines={head.contracts24h === null ? [words(WHY.contracts.words)] : rankLine(head.contractsRank, head.marketsOpen)}
      />
      <RibbonCell
        label="Collateral, est. USDC"
        value={head.collateralUsdc === null ? <NoData reason={WHY.collateral.reason} /> : collateralText(head.collateralUsdc)}
        lines={head.collateralUsdc === null ? [words(WHY.collateral.words)] : rankLine(head.collateralRank, head.marketsOpen)}
      />
      <DeadlineCell head={head} />
    </Ribbon>
  );
}

/** The cells of a settled market: the result, the price it was settled on, when it closed and when it settled. */
function settledCells(head: Hip4MarketHead, result: Hip4MarketResult) {
  const { rows } = result;
  const one = rows.length === 1 ? rows[0] : null;
  const prices = [...new Set(rows.map((row) => row.settlementPrice))];
  const price = prices.length === 1 ? prices[0] : null;
  const latest = rows.reduce((last, row) => (row.settledAt > last.settledAt ? row : last), rows[0]);
  const count = (kind: "yes" | "no" | "fraction") => rows.filter((row) => row.result.kind === kind).length;
  const noDelay = latest.settledAtSource === "detected" ? WHY.delayDetected : latest.closesAt === null ? WHY.delayNoClose : WHY.delayEarly;
  return (
    <Ribbon count={4}>
      <RibbonCell
        label="Result"
        value={<span data-result>{one ? <Words>{resultWord(one.result)}</Words> : formatCount(rows.length)}</span>}
        lines={
          one
            ? [words("payouts listed below")]
            : [
                { label: "Settled Yes", value: formatCount(count("yes")) },
                { label: "Settled No", value: formatCount(count("no")) },
                ...(count("fraction") > 0 ? [{ label: "A fraction", value: formatCount(count("fraction")) }] : []),
              ]
        }
      />
      <RibbonCell
        label="Settlement price"
        value={price === null ? <NoData reason={WHY.settlementPrice.reason} /> : priceFigure(price)}
        lines={[words(price === null ? WHY.settlementPrice.words : "as the source gives it")]}
      />
      {head.closesAt === null ? (
        <RibbonCell label="Closed" value={<NoData reason={WHY.closes.reason} />} lines={[words(WHY.closes.words)]} />
      ) : (
        momentCell("Closed", head.closesAt, head.closesKey === null ? [] : [words(`its ${closeKeyShort(head.closesKey)}`)])
      )}
      {momentCell("Settled", latest.settledAt, [
        latest.delayMs === null ? words(`no delay: ${noDelay.words}`) : { label: "After closing", value: spanText(latest.delayMs) },
        ...(latest.settledAtSource === "detected" ? [words("seen gone by then")] : []),
      ])}
    </Ribbon>
  );
}

/** The market at a glance: when it closes, what it trades and locks and the limit of its rules; once settled, its result. */
export function ThisMarketPanel({ read }: { read: ReadState<Hip4MarketPage> }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const now = useNow(30_000);
  const head = read.data?.head.data ?? null;
  const result = read.data?.result.data ?? null;
  const settled = head?.state === "settled";

  const claim = head ? `${marketNumber(head)} · ${STATE_TEXT[head.state].toLowerCase()}${head.closesAt === null ? "" : `, closing time ${fullDay(head.closesAt)}`}.` : undefined;
  const legend = settled
    ? [{ label: "A result is what a contract pays, never a price" }]
    : [
        { label: "Contracts are shares of an outcome, not dollars" },
        { label: "Collateral: our own estimate" },
        ...(head?.closesKey === "scheduledStart" ? [{ label: "For a match, the closing time is its start" }] : []),
      ];

  return (
    <Panel
      id="hip4-market-glance"
      title="This market"
      flush
      skeleton="kpis"
      skeletonSize={4}
      capture={{ filename: head ? `hip4-${head.kind}-${head.id}` : "hip4-market", claim }}
      legend={<Legend items={legend} />}
      door={hip4Door(settled ? "Settled" : "Markets")}
      reserveHeight={150}
      {...state}
    >
      {/* The rules between the cells stop short of the notes under them. */}
      <div className="pb-3">{head && (settled ? result && result.rows.length > 0 && settledCells(head, result) : openCells(head, now))}</div>
    </Panel>
  );
}
