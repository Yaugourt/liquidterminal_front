"use client";

import { memo } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import type { SpotLaunchAuction, SpotLaunches } from "@/services/spot";
import { spanText } from "../../../hip4/settled/labels";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { auctionPrice, slotHours } from "../../shared/auction";
import { hip3AuctionsDoor } from "../../shared/doors";
import { LineValue } from "../../shared/cells";
import { hypeAmount } from "../../shared/labels";
import { splitOf } from "../../shared/marks";
import { blockNote } from "../../shared/reasons";
import { TokenLink } from "../../shared/TokenLink";
import { SaleToken } from "../cells";
import { agoText, holdsRule, stampText } from "../model";
import type { SpotLaunchesRead } from "../read";

const pick = (answer: SpotLaunches) => answer.auction;
const EXPECTED = ["hyperliquid"] as const;

/** A time of the ribbon's lines: the panel says its times are UTC, so the narrow cells do not repeat it. */
/** A date and time of a cell line, on two lines on the narrowest phones. */
const lineTime = (ms: number) => <LineValue className="max-[380px]:w-[52px]">{stampText(ms).replace(" UTC", "")}</LineValue>;

const notListedYet = <NoData reason="The sale is not in the list of sales yet" />;

function cells(a: SpotLaunchAuction, readAt: number | null) {
  const price = auctionPrice(a);
  const sold = a.soldHype !== null;
  // A deploy state can be old enough to still show a slot that has ended.
  const ended = readAt !== null && readAt >= a.endAt;
  const rule = holdsRule(a);
  const newest = a.newest;
  return [
    <RibbonCell
      key="price"
      label={price.label}
      value={price.value === null ? <NoData reason="The price of the slot is not read" /> : hypeAmount(price.value)}
      lines={[
        { label: "Slot start", value: hypeAmount(a.startHype) },
        { label: "Floor", value: hypeAmount(a.floorHype) },
      ]}
    />,
    <RibbonCell
      key="end"
      label={ended || readAt === null ? "Slot" : "Slot ends in"}
      value={readAt === null ? <NoData reason="The time of the read is not known" /> : ended ? "Ended" : spanText(a.endAt - readAt)}
      split={readAt === null || ended ? undefined : splitOf(readAt - a.startAt, a.endAt - a.startAt)}
      lines={[
        { label: "Started", value: lineTime(a.startAt) },
        { label: ended ? "Ended" : "Ends", value: lineTime(a.endAt) },
      ]}
    />,
    <RibbonCell
      key="slot"
      label="This slot"
      value={sold ? "Sold" : "Open"}
      lines={
        sold
          ? [
              { label: "Token", value: a.slotSale ? <SaleToken token={a.slotSale.token} reason={a.slotSale.tokenReason} /> : notListedYet },
              { label: "At", value: a.slotSale ? lineTime(a.slotSale.at) : notListedYet },
            ]
          : [{ label: "Sale", value: <LineValue className="max-[1300px]:w-[64px]">none at the read</LineValue> }]
      }
    />,
    <RibbonCell
      key="next"
      label="Next slot, expected"
      value={rule ? hypeAmount(a.next.startHype) : <NoData reason="The open slot does not last 31 hours: the rule of the slots cannot be applied" />}
      lines={[{ label: "Starts", value: lineTime(a.next.startAt) }, ...(rule ? [{ label: "Rule", value: sold ? "2 x paid" : "floor" }] : [])]}
    />,
    <RibbonCell
      key="newest"
      label="Newest token"
      value={newest ? `#${newest.token.index}` : <NoData reason="The list of tokens is not read" />}
      lines={
        newest
          ? [
              {
                label: "Token",
                value: (
                  <span className="block max-w-[92px] truncate" title={newest.token.name}>
                    <TokenLink token={newest.token} />
                  </span>
                ),
              },
              { label: "Sold", value: newest.deployedAt === null ? <NoData reason="The details of this token are not read" /> : lineTime(newest.deployedAt) },
              ...(!sold && a.lastSale && readAt !== null ? [{ label: "No sale for", value: agoText(readAt, a.lastSale.at) }] : []),
            ]
          : []
      }
    />,
  ];
}

/** How the price of the open slot moves, only while the rule holds. */
function fallNote(a: SpotLaunchAuction): string[] {
  if (!holdsRule(a)) return [];
  const falls = a.startHype > a.floorHype ? "The price falls in a straight line to the floor over the slot" : "The slot started at the floor: its price does not move";
  return [`One sale per ${slotHours(a.endAt - a.startAt)}-hour slot`, falls];
}

/** The slot of the spot deploy auction as read at one time, the one expected after it and the latest token. */
export const AuctionPanel = memo(function AuctionPanel({ read }: { read: SpotLaunchesRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.auction ?? null;
  const data = block?.data ?? null;
  const note = block ? blockNote(block) : null;
  const items = [...(data ? fallNote(data) : []), ...(note ? [note] : [])].map((label) => ({ label }));

  return (
    <Panel
      id="spot-launches-auction"
      title="Deploy auction"
      suffix="HYPE, times in UTC"
      flush
      skeleton="kpis"
      skeletonSize={5}
      // No claim: two rows of five cells are all an image has room for.
      capture={{ filename: "spot-deploy-auction-launches" }}
      legend={items.length > 0 ? <Legend items={items} className="!whitespace-normal" /> : undefined}
      door={hip3AuctionsDoor()}
      {...state}
    >
      {data && (
        <div className="pb-3">
          <Ribbon count={5}>{cells(data, block?.readAt ?? null)}</Ribbon>
        </div>
      )}
    </Panel>
  );
});
