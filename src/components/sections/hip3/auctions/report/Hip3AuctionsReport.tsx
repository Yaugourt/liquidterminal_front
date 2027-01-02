"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { compactHype, formatCount } from "@/lib/formatters/numberFormatting";
import { useHip3Registrations, type Hip3AuctionHistoryRow, type Hip3Auctions, type Hip3DexRegistrationRow } from "@/services/hip3";
import { useReportedRead } from "../../../perpetuals/market/reads";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { createSourceList, readNote, ReportFigure, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { Wallet } from "../../../perpetuals/shared/Wallet";
import { fitColumns, track, type FitColumn } from "../../shared/fitColumns";
import { dateText, instantText, pctText, spanText } from "../../shared/labels";
import { monthName } from "../../shared/months";
import { AuctionChart } from "../AuctionChart";
import { latestMonths } from "../charts-model";
import { FLOOR_HYPE, REASON, causeText, groupText, hypeFigure, windowWords } from "../labels";
import { chartSlots, nowView, oldestReadAt } from "../model";
import { buildAuctionsReport, type AuctionsChapter } from "./model";

const chapterNote = (text: string, sources: readonly number[]) => `${text} Source${sources.length > 1 ? "s" : ""} ${sources.join(" and ")}.`.trim();
/** `6 Dec 06:00`: the day and the time of an instant; the header of the column says UTC. */
const stamp = (ms: number) => `${formatUtcDay(ms)} ${formatUtcClock(ms)}`;
const nameOf = (market: string) => market.slice(market.indexOf(":") + 1);

/** Under this width of its box a table of the Report puts the secondary value under the main one. */
const NARROW = 420;

/** A value and, under it, its secondary value: the two-line cell a narrow table uses instead of a third column. */
function TwoLine({ main, sub, title }: { main: ReactNode; sub?: ReactNode; title?: string }) {
  return (
    <span className="flex min-w-0 flex-col" title={title}>
      <span className="truncate leading-[18px]">{main}</span>
      {sub !== undefined && sub !== null && <span className="truncate text-[12px] leading-4 text-text-secondary">{sub}</span>}
    </span>
  );
}

/** The past auctions on paper: the winner column leaves first when the box is narrow, and the market sits under the date. */
function PastTable({ rows }: { rows: readonly Hip3AuctionHistoryRow[] }) {
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const columns = useMemo(() => {
    const anyMarket = rows.some((row) => row.market !== null);
    const anyWinner = rows.some((row) => row.winner !== null);
    const list: Array<FitColumn<Hip3AuctionHistoryRow> | false> = [
      { id: "ended", header: "Ended, UTC", width: track(104, true), need: 104, fold: 0, cell: (row) => <TwoLine main={stamp(row.endedAt)} sub={anyMarket && row.market !== null ? nameOf(row.market) : undefined} title={dateText(row.endedAt)} /> },
      { id: "start", header: "Start", width: track(56), need: 56, fold: 0, numeric: true, cell: (row) => hypeFigure(row.startPriceHype) },
      { id: "cleared", header: "Cleared", width: track(64), need: 64, fold: 0, numeric: true, cell: (row) => (row.clearedPriceHype === null ? <span className="text-text-secondary">No taker</span> : hypeFigure(row.clearedPriceHype)) },
      { id: "taken", header: "Taken after, est.", width: track(112), need: 112, fold: 2, numeric: true, cell: (row) => (row.status === "expired" ? <NoData reason={REASON.noTaker} /> : row.takenAfterS === null ? <NoData reason={REASON.takenAfter} /> : spanText(row.takenAfterS)) },
      anyWinner && { id: "winner", header: "Winner", width: track(160), need: 160, fold: 3, cell: (row) => (row.winner === null ? <NoData reason={row.status === "expired" ? REASON.noTaker : REASON.winner} /> : <Wallet address={row.winner} />) },
    ];
    return fitColumns(list.filter((column): column is FitColumn<Hip3AuctionHistoryRow> => column !== false), boxWidth);
  }, [rows, boxWidth]);
  const anyMarket = rows.some((row) => row.market !== null);
  return (
    <div ref={boxRef} className="min-w-0">
      <DataTable caption="The last past auctions, the latest first" columns={columns} rows={rows} rowId={(row) => String(row.startedAt)} rowHeight={anyMarket ? 38 : 30} />
    </div>
  );
}

/** The latest registered markets on paper: the signer leaves when the box is narrow, and the time sits under the market. */
function LatestTable({ rows }: { rows: readonly Hip3DexRegistrationRow[] }) {
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const narrow = boxWidth > 0 && boxWidth < NARROW;
  const columns = useMemo(() => {
    const gas = (row: Hip3DexRegistrationRow) => (row.gasAbs === null ? <NoData reason="The feed gives no gas for this attempt" /> : compactHype(row.gasAbs, { decimals: 2 }));
    const list: Array<FitColumn<Hip3DexRegistrationRow>> = narrow
      ? [
          { id: "market", header: "Market", width: track(120, true), need: 120, fold: 0, cell: (row) => <TwoLine main={nameOf(row.market)} sub={`${row.dex ?? ""} ${stamp(row.time)}`.trim()} /> },
          { id: "gas", header: "Gas, HYPE", width: track(84), need: 84, fold: 0, numeric: true, cell: gas },
        ]
      : [
          { id: "time", header: "Time, UTC", width: track(104), need: 104, fold: 0, cell: (row) => stamp(row.time) },
          { id: "market", header: "Market", width: track(140, true), need: 140, fold: 0, cell: (row) => <TwoLine main={nameOf(row.market)} sub={row.dex ?? undefined} /> },
          { id: "gas", header: "Gas, HYPE", width: track(84), need: 84, fold: 1, numeric: true, cell: gas },
          { id: "signer", header: "Signed by", width: track(176), need: 176, fold: 2, cell: (row) => <Wallet address={row.user} /> },
        ];
    return fitColumns(list, boxWidth);
  }, [boxWidth, narrow]);
  return (
    <div ref={boxRef} className="min-w-0">
      <DataTable caption="The latest registered markets" columns={columns} rows={rows} rowId={(row) => `${row.hash}-${row.market}`} rowHeight={38} />
    </div>
  );
}

interface Line {
  id: string;
  label: string;
  /** The instant the line is about, written under its label so a narrow sheet never wraps it. */
  when?: string;
  value: ReactNode;
}

/**
 * The Report of the HIP-3 Auctions tab: the same page written on paper, from the answer the screen already holds (no second
 * read of the auction). The title is the strongest finding, the contents list the findings, each chapter has its table, then
 * the method and the numbered sources with their read times. A block that was not read leaves its chapter unwritten. The
 * latest registered markets are the one lazy read, asked when the Report opens. Every table has the columns of its chapter
 * only, so none scrolls: a narrow table puts the secondary value under the main one.
 */
export function Hip3AuctionsReport({ data, onRetry }: { data: Hip3Auctions; onRetry: () => void }) {
  const registrationsHook = useHip3Registrations("ok", null, "all", 1);
  const registrations = registrationsHook.data ?? null;
  useReportedRead("registrations", registrations?.data ? registrations.readAt : null);
  const latest = useMemo(() => registrations?.data?.rows.slice(0, 8) ?? [], [registrations]);
  const model = useMemo(() => buildAuctionsReport(data), [data]);
  const readAt = oldestReadAt(data);
  const now = useMemo(() => nowView(data.current), [data]);

  const chapters: AuctionsChapter[] = useMemo(() => {
    const first = latest[0];
    if (!first) return model.chapters;
    return [...model.chapters, { id: "latest", subject: "Latest registrations", title: `The latest registered market is ${nameOf(first.market)}${first.dex ? ` on ${first.dex}` : ""}, on ${dateText(first.time)}, ${formatUtcClock(first.time)} UTC.`, text: `The ${formatCount(latest.length)} latest registered markets, newest first.` }];
  }, [model, latest]);
  if (chapters.length === 0 || readAt === null) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="No auction to report" />;

  const sources = createSourceList();
  const auctionSource = () => sources.cite("auction", `Hyperliquid, state of the deploy auction${readNote(data.current.readAt)}.`);
  const historySource = () => sources.cite("history", `HypeDexer, history of the deploy auctions, read through Liquid Terminal${readNote(data.history.readAt)}.`);
  const registrationsSource = () => sources.cite("registrations", `Liquid Terminal, counts of the market registrations by DEX and of the failed attempts by cause${readNote(data.byDex.readAt)}.`);
  const latestSource = () => sources.cite("latest", `Liquid Terminal, list of the latest registered markets${readNote(registrations?.readAt)}.`);
  const counters = { figure: 1, table: 0 };
  const label = (kind: "figure" | "table") => `${kind === "figure" ? "Figure" : "Table"} ${++counters[kind]}`;

  const auction = data.current.data;
  const history = data.history.data;
  const byDex = data.byDex.data;
  const causes = data.causes.data;
  const months = data.registrationsByMonth?.data ?? null;
  const lastMonths = months ? latestMonths(months) : null;

  const draw = (chapter: AuctionsChapter): { label: string; caption: string; note: ReactNode; figure: ReactNode } | null => {
    switch (chapter.id) {
      case "auction": {
        if (!auction) return null;
        const open = now.status === "open" && now.price !== null;
        const lines: Line[] = [
          { id: "price", label: "Price at the read", when: `${formatUtcClock(data.current.readAt ?? 0)} UTC`, value: open ? `${hypeFigure(now.price as number)} HYPE` : <NoData reason={now.line ?? REASON.price} /> },
          { id: "start", label: "Start", when: `${stamp(auction.slot.startsAt)} UTC`, value: `${hypeFigure(auction.slot.startGasHype)} HYPE` },
          { id: "floor", label: "Floor", value: `${hypeFigure(FLOOR_HYPE)} HYPE` },
          { id: "end", label: "End", when: `${stamp(auction.slot.endsAt)} UTC`, value: open && now.timeLeftS !== null ? `${spanText(now.timeLeftS)} after the read` : <NoData reason="The slot is not plainly open: no time left is given" /> },
          ...(auction.lastCleared ? [{ id: "last", label: "Last cleared", when: `slot ended ${stamp(auction.lastCleared.endedAt)} UTC`, value: `${hypeFigure(auction.lastCleared.priceHype)} HYPE` }] : []),
        ];
        const columns: DataTableColumn<Line>[] = [
          { id: "what", header: "Deploy auction", width: "minmax(0,1fr)", cell: (row) => <TwoLine main={row.label} sub={row.when} /> },
          { id: "value", header: "Value", width: "minmax(96px,auto)", numeric: true, cell: (row) => row.value },
        ];
        return {
          label: label("table"),
          caption: "The deploy auction at the read",
          note: chapterNote(`Floor: the rule of the auction.${now.line !== null ? ` ${now.line}` : ""}`, [auctionSource()]),
          figure: <DataTable caption="The deploy auction at the read" columns={columns} rows={lines} rowId={(row) => row.id} rowHeight={38} />,
        };
      }
      case "past": {
        if (!history) return null;
        const rows = history.rows.slice(0, 20);
        return {
          label: label("table"),
          caption: `The last ${formatCount(rows.length)} auctions, the latest first`,
          note: chapterNote("", [historySource()]),
          figure: <PastTable rows={rows} />,
        };
      }
      case "dex": {
        if (!byDex) return null;
        const columns: DataTableColumn<(typeof byDex.rows)[number]>[] = [
          { id: "dex", header: "DEX", width: "minmax(0,1fr)", cell: (row) => (row.dex === null ? <span className="text-text-secondary" title="A registered market whose name does not carry its DEX">No DEX named</span> : <span className="mono">{row.dex}</span>) },
          { id: "registered", header: "Registered", width: "minmax(72px,auto)", numeric: true, cell: (row) => formatCount(row.registered) },
          { id: "share", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: (row) => (row.share === null ? <NoData reason="The share is not computed" /> : pctText(row.share)) },
          ...(lastMonths ? [{ id: "latest", header: "Last month", width: "minmax(80px,auto)", numeric: true, cell: (row: (typeof byDex.rows)[number]) => (lastMonths.has(row.dex) ? monthName(lastMonths.get(row.dex) as string) : <NoData reason="No month on record" />) }] : []),
        ];
        return {
          label: label("table"),
          caption: `Registered markets by DEX, ${windowWords(byDex.window)}`,
          note: chapterNote([lastMonths ? "Last month: the latest month with a registration, all time." : "", byDex.rows.some((row) => row.dex === null) ? "No DEX named: the market name does not carry its DEX." : ""].filter(Boolean).join(" "), [registrationsSource()]),
          figure: <DataTable caption="Registered markets by DEX" columns={columns} rows={byDex.rows} rowId={(row) => row.dex ?? "none"} rowHeight={30} />,
        };
      }
      case "causes": {
        if (!causes) return null;
        const columns: DataTableColumn<(typeof causes.causes)[number]>[] = [
          { id: "cause", header: "Cause", width: "minmax(0,1fr)", cell: (row) => <TwoLine main={causeText(row.cause)} sub={groupText(row.group)} /> },
          { id: "count", header: "Attempts", width: "minmax(64px,auto)", numeric: true, cell: (row) => formatCount(row.count) },
          { id: "share", header: "Share", width: "minmax(56px,auto)", numeric: true, cell: (row) => (row.share === null ? <NoData reason="The share is not computed" /> : pctText(row.share)) },
        ];
        return {
          label: label("table"),
          caption: `Failed attempts by cause, ${windowWords(causes.window)}`,
          note: chapterNote("The causes are the page's plain words for the message the feed gives, grouped under the cause.", [registrationsSource()]),
          figure: <DataTable caption="Failed attempts by cause" columns={columns} rows={causes.causes} rowId={(row) => row.cause} rowHeight={38} />,
        };
      }
      case "latest":
        return { label: label("table"), caption: "The latest registered markets", note: chapterNote("Registered markets only, the latest first.", [latestSource()]), figure: <LatestTable rows={latest} /> };
    }
  };

  // The chapters are drawn first, so the source numbers they cite are known before the list is printed.
  const drawn = chapters.map((chapter) => ({ chapter, figure: draw(chapter) })).filter((entry) => entry.figure !== null);
  const slots = history ? chartSlots(history, auction, data.current.readAt) : [];
  const titleFigure =
    slots.length > 0 ? (
      <ReportFigure label="Figure 1" caption={`The last ${formatCount(Math.min(20, history?.rows.length ?? 0))} deploy auctions${slots.some((slot) => slot.status === "open") ? " and the one in progress" : ""}`} note={chapterNote("Each auction starts at its price and falls in a straight line; a dot is the price a taker paid, a dotted line an auction nobody took.", [historySource(), auctionSource()])}>
        <AuctionChart slots={slots} height={170} label="The last deploy auctions, each falling in a straight line from its start price" tip={(slot) => `${instantText(slot.startsAt)}, start ${hypeFigure(slot.startPrice)} HYPE${slot.price !== null ? `, ${slot.status === "open" ? "at the read" : "cleared"} ${hypeFigure(slot.price)}` : ", no taker"}`} />
      </ReportFigure>
    ) : undefined;

  return (
    <PageSection className="space-y-0">
      <ReportSheet
        kicker="HIP-3 · Auctions"
        title={model.title}
        deck={model.deck}
        readAt={new Date(readAt)}
        findings={drawn.map(({ chapter }) => ({ id: `report-${chapter.id}`, text: chapter.title }))}
        figure={titleFigure}
        sources={sources.list()}
      >
        {drawn.map(({ chapter, figure }, index) => (
          <div key={chapter.id}>
            <ReportChapter id={`report-${chapter.id}`} n={index + 1} subject={chapter.subject} title={chapter.title} figure={figure ? <ReportFigure label={figure.label} caption={figure.caption} note={figure.note}>{figure.figure}</ReportFigure> : undefined}>
              <p>{chapter.text}</p>
            </ReportChapter>
          </div>
        ))}
        <section aria-label="Method" className="mt-10 grid grid-cols-[56px_minmax(0,1fr)] gap-x-10 border-t-2 border-text-primary pt-5 max-[900px]:grid-cols-1">
          <h3 className="col-start-2 mb-1 text-[15px] font-semibold leading-6 max-[900px]:col-start-1">Method</h3>
          <div className="col-start-2 max-w-[72ch] space-y-3 text-[14px] leading-[22px] text-text-secondary max-[900px]:col-start-1">
            {model.method.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </section>
      </ReportSheet>
    </PageSection>
  );
}
