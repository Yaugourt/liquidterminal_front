"use client";

import { useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { useViewRows } from "@/components/socle/PanelView";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { BarCell } from "@/components/socle/RankBar";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { PfCycle, PfGossipCycles, PfWinner, PriorityFeesOverview } from "@/services/priority-fees";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { absentSlots, absentWords, countText, hypeText } from "../model";
import type { PfRead } from "../read";
import { spanWords } from "./GlancePanel";

const EXPECTED = ["hypedexer"] as const;
const pick = (answer: PriorityFeesOverview) => answer.gossipCycles;
const isEmpty = (data: PfGossipCycles) => data.auctions === 0;
type View = "ip" | "auction";
const VIEWS = [
  { value: "ip" as const, label: "By IP" },
  { value: "auction" as const, label: "By auction" },
];
const MIN_BAR = 0.01;
const when = (ms: number) => `${formatUtcDay(ms)} ${formatUtcClock(ms)}`;
const unpriced = <NoData reason="Sold to nobody, or its price is not known" />;
const unknownWinner = <NoData reason="The next auction of the slot was not read" />;

/**
 * The gossip auctions over in the window read: by IP (auctions won, read from the next auction of each slot, and the HYPE
 * they burned) or auction by auction, at the prices of "Gossip auction prices". The title writes the real window of the copy,
 * which can be shorter than 24 hours while it fills. An auction without a known price adds nothing: the burn is a floor. The API
 * masks the IPs and gives each winner a key: two rows with the same masked IP are two addresses.
 */
export function GossipWinnersPanel({ read }: { read: PfRead }) {
  const phone = useIsPhone();
  const pageSize = useViewRows(10, 25);
  const [view, setView] = useState<View>("ip");
  const [slot, setSlot] = useState<string>("all");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.gossipCycles.data ?? null;
  const winners = useMemo(() => data?.winners ?? [], [data]);
  const slotOptions = useMemo(() => [{ value: "all", label: "All" }, ...(data?.bySlot ?? []).map((s) => ({ value: String(s.slot), label: `Slot ${s.slot}` }))], [data]);
  const cycles = useMemo(() => (data?.recent ?? []).filter((c) => slot === "all" || String(c.slot) === slot), [data, slot]);
  const maxWon = winners[0]?.won ?? 0;

  const ipColumns: DataTableColumn<PfWinner>[] = [
    { id: "ip", header: "IP", width: "minmax(130px,1fr)", cell: (w) => <span className="mono">{w.ip}</span> },
    {
      id: "won",
      header: "Auctions won",
      width: "minmax(150px,1fr)",
      numeric: true,
      sortValue: (w) => w.won,
      cell: (w) => (
        <span className="flex items-center justify-end gap-2">
          <span className="w-[72px] shrink-0">{maxWon > 0 && w.won >= maxWon * MIN_BAR ? <BarCell segments={[{ value: w.won, tone: "hip3" }]} max={maxWon} /> : null}</span>
          <span className="mono">{countText(w.won)}</span>
        </span>
      ),
    },
    { id: "burned", header: "HYPE burned", width: "112px", numeric: true, sortValue: (w) => w.burned, cell: (w) => (w.priced === 0 ? <NoData reason="None of its auctions has a known price" /> : <span className="mono">{hypeText(w.burned)}</span>) },
    { id: "priced", header: "With a price", width: "96px", captureHide: true, numeric: true, sortValue: (w) => w.priced, cell: (w) => <span className="mono">{countText(w.priced)}</span> },
    { id: "last", header: "Last win, UTC", width: "116px", sortValue: (w) => w.lastWin, cell: (w) => <span className="mono">{when(w.lastWin)}</span> },
  ];
  const cycleColumns: DataTableColumn<PfCycle>[] = [
    { id: "start", header: "Auction start, UTC", width: "136px", sortValue: (c) => c.start, firstDirection: "desc", cell: (c) => <span className="mono">{when(c.start)}</span> },
    { id: "slot", header: "Slot", width: "56px", numeric: true, cell: (c) => <span className="mono">{c.slot}</span> },
    { id: "price", header: "Price, HYPE", width: "136px", numeric: true, sortValue: (c) => c.price, cell: (c) => (c.price === null ? unpriced : <span className="mono">{hypeText(c.price)}</span>) },
    { id: "winner", header: "Winner", width: "minmax(130px,1fr)", cell: (c) => (c.winner === null ? unknownWinner : <span className="mono">{c.winner}</span>) },
  ];

  const title = data ? spanWords(data.from, data.to) : "";
  return (
    <Panel
      id="pf-gossip-winners"
      title="Gossip winners"
      suffix={data ? `auctions started ${title}` : undefined}
      controlWraps
      control={
        <div className="flex flex-wrap items-center gap-2">
          {view === "auction" && <PanelSegment label="Slot" options={slotOptions} value={slot} onChange={setSlot} />}
          <PanelSegment label="View" options={VIEWS} value={view} onChange={setView} />
        </div>
      }
      capture={{ filename: `priority-gossip-${view}` }}
      legend={
        <Legend
          items={[
            { label: "Winner: the IP the next auction of the slot names" },
            ...(data && data.unpriced > 0 ? [{ label: `${countText(data.unpriced)} ${data.unpriced === 1 ? "auction has" : "auctions have"} no known price: the burn is a floor` }] : []),
            ...(read.data ? absentWords(absentSlots(read.data)).map((label) => ({ label })) : []),
            ...(data ? data.byDay.map((d) => ({ label: `${formatUtcDay(d.day)}: ${hypeText(d.burned)} HYPE over ${countText(d.auctions)} auctions` })) : []),
          ]}
        />
      }
      emptyLabel="No gossip auction is over in the window"
      skeletonSize={8}
      reserveHeight={420}
      {...state}
    >
      {view === "ip" ? (
        phone ? (
          <PhoneCards
            rows={winners}
            rowId={(w) => w.key}
            title="Gossip winners by IP"
            description="The IPs that won gossip auctions in the window read."
            card={(w) => (
              <PhoneCard
                head={<span className="mono min-w-0 truncate">{w.ip}</span>}
                values={[<CardValue key="w" label="Auctions won" value={countText(w.won)} />, <CardValue key="b" label="HYPE burned" value={w.priced === 0 ? <NoData reason="No known price" /> : hypeText(w.burned)} />, <CardValue key="l" label="Last win" value={when(w.lastWin)} />]}
              />
            )}
          />
        ) : (
          <DataTable caption="Gossip auctions won by IP" columns={ipColumns} rows={winners} rowId={(w) => w.key} rowHeight={32} captureRows={10} emptyLabel="No auction has a known winner yet" />
        )
      ) : phone ? (
        <PhoneCards
          rows={cycles}
          rowId={(c) => `${c.slot}-${c.start}`}
          title="Gossip auctions over"
          description="The latest gossip auctions over, newest first."
          card={(c) => (
            <PhoneCard
              head={
                <>
                  <span className="mono shrink-0">{when(c.start)}</span>
                  <span className="text-text-secondary">slot {c.slot}</span>
                </>
              }
              values={[<CardValue key="p" label="Price, HYPE" value={c.price === null ? unpriced : hypeText(c.price)} />, <CardValue key="w" label="Winner" value={c.winner === null ? unknownWinner : c.winner} />]}
            />
          )}
        />
      ) : (
        <DataTable caption="The latest gossip auctions over" columns={cycleColumns} rows={cycles} rowId={(c) => `${c.slot}-${c.start}`} rowHeight={32} pageSize={pageSize} captureRows={12} emptyLabel="No auction over on this slot" />
      )}
    </Panel>
  );
}
