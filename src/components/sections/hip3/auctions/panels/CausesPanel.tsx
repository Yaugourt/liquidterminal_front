"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Panel } from "@/components/socle/Panel";
import { BarCell, RankBar } from "@/components/socle/RankBar";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip3AuctionWindow, Hip3Auctions } from "@/services/hip3";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../../perpetuals/shared/checkup/StatusLine";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pctText } from "../../shared/labels";
import { AUCTION_WINDOWS, causeText, groupText, windowWords } from "../labels";
import type { Hip3AuctionsRead } from "../read";
import { WindowSwitch } from "../WindowSwitch";

const pick = (answer: Hip3Auctions) => answer.causes;
const EXPECTED = ["liquidterminal"] as const;

/**
 * The failed attempts to register a market in a window, by cause in plain words, each with the group it belongs to (the
 * auction itself, the deployer or DEX, the stake, the account, the market name). The window is the page's, the same as the
 * registrations by DEX. The share of attempts that failed is shown only when the registrations of the same window are read.
 */
export function CausesPanel({ read, window, onWindow }: { read: Hip3AuctionsRead; window: Hip3AuctionWindow; onWindow: (window: Hip3AuctionWindow) => void }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const data = read.data?.causes.data ?? null;
  const registered = read.data?.byDex.data?.total ?? null;
  const rows = useMemo(() => data?.causes ?? [], [data]);
  const words = AUCTION_WINDOWS.find((entry) => entry.value === window)?.label ?? window;
  const control = <WindowSwitch value={window} onChange={onWindow} />;

  if (data !== null && data.failed === 0) {
    return (
      <StatusLine title="No failed attempt" control={control}>
        {`No attempt to register a market failed in ${windowWords(window)}.`}
      </StatusLine>
    );
  }
  const auction = data?.groups.find((group) => group.group === "auction") ?? null;
  const attempts = data !== null && registered !== null ? data.failed + registered : null;

  return (
    <Panel
      id="hip3-auctions-causes"
      title="Failed attempts"
      suffix={words}
      control={control}
      capture={{ filename: "hip3-failed-attempts", claim: data && rows[0] ? `${formatCount(data.failed)} attempts to register a market failed in ${windowWords(window)}; the most common cause is "${causeText(rows[0].cause).toLowerCase()}".` : undefined }}
      figures={
        data && (
          <Figures>
            <Figure label="Failed" value={formatCount(data.failed)} sub={attempts !== null && attempts > 0 ? `${pctText(data.failed / attempts)} of attempts` : "attempts"} />
            {auction && <Figure label="On the auction" size="sm" value={formatCount(auction.count)} sub={auction.share !== null ? `${pctText(auction.share)} of failures` : undefined} />}
            <Figure label="Causes" size="sm" value={formatCount(rows.length)} sub="different messages" />
          </Figures>
        )
      }
      emptyLabel="No failed attempt"
      skeletonSize={6}
      reserveHeight={260}
      {...state}
    >
      {phone ? (
        // A cause is a sentence: on a phone it takes the whole line, and its bar, count and share sit under it.
        <ul aria-label={`Failed attempts by cause, ${windowWords(window)}`} className="-mt-1">
          {rows.map((row) => (
            <li key={row.cause} className="border-t border-border-subtle py-2 first:border-t-0">
              <div className="flex flex-wrap items-center gap-x-1.5 text-[14px] leading-5">
                <span>{causeText(row.cause)}</span>
                <em className="shrink-0 rounded-[3px] border border-border-subtle px-1 font-sans text-[12px] not-italic leading-4 text-text-secondary">{groupText(row.group)}</em>
              </div>
              <div className="mt-1 flex items-center gap-x-2">
                <span className="min-w-[56px] flex-1">
                  <BarCell segments={[{ value: row.count, tone: "hip3" }]} max={rows[0]?.count ?? 1} />
                </span>
                <span className="mono text-[14px]">{formatCount(row.count)}</span>
                <span className="mono w-11 shrink-0 text-right text-[12px] text-text-secondary">{row.share === null ? "" : pctText(row.share)}</span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <RankBar
          caption={`Failed attempts by cause, ${windowWords(window)}`}
          head={["Cause", "", "Attempts", "Share"]}
          rows={rows.map((row) => ({
            id: row.cause,
            label: (
              <span className="inline-flex min-w-0 items-center">
                <span className="truncate">{causeText(row.cause)}</span>
                <em className="ml-1.5 shrink-0 rounded-[3px] border border-border-subtle px-1 font-sans text-[12px] not-italic leading-4 text-text-secondary">{groupText(row.group)}</em>
              </span>
            ),
            segments: [{ value: row.count, tone: "hip3" as const }],
            value: formatCount(row.count),
            share: row.share === null ? undefined : pctText(row.share),
          }))}
        />
      )}
    </Panel>
  );
}
