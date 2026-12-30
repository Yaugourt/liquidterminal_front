"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardPanel, type BoardRow } from "@/components/socle/PanelBoard";
import type { PanelView } from "@/components/socle/panel-view";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { ChartPart, TablePart, usePanelView } from "@/components/socle/PanelView";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { cn } from "@/lib/utils";
import { useHip4Market, type Block, type Hip4MarketPage as MarketPage, type Hip4MarketRef } from "@/services/hip4";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { MissingLine } from "../shared/MissingLine";
import { CandlesProvider } from "./candles-read";
import { HIP4_MARKET_FAQ } from "./faq";
import { GONE_TEXT, listText, marketNumber, noPriceLine } from "./labels";
import { MarketBar } from "./MarketBar";
import { anyPrice, openingOutcome, outcomeName, outcomeOf, sideName } from "./model";
import { BookPanel } from "./panels/BookPanel";
import { HistoryPanel } from "./panels/HistoryPanel";
import { HourOfDayPanel } from "./panels/HourOfDayPanel";
import { OutcomesPanel } from "./panels/OutcomesPanel";
import { PayoutPanel } from "./panels/PayoutPanel";
import { RulesPanel } from "./panels/RulesPanel";
import { SidesPanel } from "./panels/SidesPanel";
import { ThisMarketPanel } from "./panels/ThisMarketPanel";
import { TradeSizePanel } from "./panels/TradeSizePanel";
import { TradesPanel, type SideLabel } from "./panels/TradesPanel";
import { Hip4MarketReport } from "./report/Hip4MarketReport";

const HIP4 = HL_SECTIONS.find((section) => section.id === "hip4");

/** A market's number in an address, as the back takes it. */
const NUMBER = /^\d{1,9}$/;

/** The side of an outcome, in words: the outcome and Yes or No in a question, the side's own name otherwise. */
function sideLabelOf(page: MarketPage | null): SideLabel {
  const rows = page?.outcomes.data?.rows ?? [];
  const question = page?.head.data?.kind === "question";
  return (outcomeId, side) => {
    const row = outcomeOf(rows, outcomeId);
    if (!row) return `Outcome ${outcomeId}`;
    if (!question) return sideName(row, side);
    return `${outcomeName(row)} · ${row.sides[side].name ?? (side === 0 ? "Yes" : "No")}`;
  };
}

/** The door of a page that has no market to show. */
function ToMarkets() {
  return (
    <Link href="/hip4/markets" className="focus-ring inline-flex min-h-6 items-center rounded-[2px] text-text-primary underline underline-offset-2">
      Open the Markets tab
    </Link>
  );
}

function Top({ head, number }: { head: MarketPage["head"]["data"]; number: string | null }) {
  const section = HIP4 ? rebuiltGroup(HIP4) : undefined;
  return (
    <>
      {section && <SectionHeader section={section} title="HIP-4" photo={PERPETUALS_PHOTO} activeHref="/hip4/markets" />}
      <MarketBar head={head} number={number} />
    </>
  );
}

/** A panel of the screen: folded under its title on a phone. */
function Folded({ title, summary, children }: { title: string; summary: string; children: ReactNode }) {
  const phone = useIsPhone();
  if (!phone) return <>{children}</>;
  return (
    <PhoneFold title={title} summary={summary}>
      {children}
    </PhoneFold>
  );
}

/**
 * The page of one HIP-4 market. One read (`/hip4/market/<kind>/<id>`, every 60 s while mounted) feeds the strip, the
 * ribbon, the outcomes, the rules and the result; the book, the price history and the latest trades each own their read
 * and only run while their panel is mounted. A settled market is its result, what each side pays and one line for what is
 * no longer served: no empty panel. In Charts and Tables the book and the history, which stand side by side in All, part
 * ways: the book is a table, the history a chart.
 */
function Hip4MarketBody({ market }: { market: Hip4MarketRef }) {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const view = usePanelView();
  const hook = useHip4Market(market);
  const answer = useReadState({ data: hook.page, isLoading: hook.isLoading, error: hook.error, isStale: hook.isStale, refetch: hook.refetch });
  const page = answer.data;
  const [asked, setAsked] = useState<number | null>(null);
  const [historyOff, setHistoryOff] = useState(false);
  const sideLabel = useMemo(() => sideLabelOf(page), [page]);
  const choose = useCallback((id: number) => setAsked(id), []);

  const head = page?.head.data ?? null;
  useReportReadTime(page ? (page.head.readAt ?? page.result.readAt) : null);

  const top = <Top head={head} number={marketNumber(market)} />;
  const retry = answer.refetch;

  if (hook.missing !== null) {
    return (
      <>
        {top}
        <PanelStack>
          <StatusLine title={hook.missing === "unknown" ? "No market with this number" : "This is not a market number"}>
            {hook.missing === "unknown" ? "It is neither listed nor among the results held. " : "A market number holds up to 9 digits. "}
            <ToMarkets />
          </StatusLine>
        </PanelStack>
      </>
    );
  }

  if (page === null) {
    const failed = answer.hasError && !answer.isLoading;
    return (
      <>
        {top}
        <ScreenOnly>
          <PanelStack>
            {failed ? (
              <StatusLine title="This market could not be read" action={{ label: "Retry", onClick: retry }}>
                The figures did not come back. They are asked again by themselves.
              </StatusLine>
            ) : (
              <PanelRow variant="full">
                <ThisMarketPanel read={answer} />
              </PanelRow>
            )}
          </PanelStack>
        </ScreenOnly>
        <ReportOnly>
          <PanelStack>
            <ReportWaiting failed={failed} onRetry={retry} loadingText="Reading the market" />
          </PanelStack>
        </ReportOnly>
      </>
    );
  }

  // Without a head the state is not known: a result in the answer is the only sign of a settled market.
  const settled = head ? head.state === "settled" : page.result.data !== null;
  const closed = head?.state === "awaiting";
  const isolated = market.kind === "outcome" && head?.kind !== "question";
  // A named outcome's address opens its question: the outcome asked for is the one chosen.
  const chosen = asked ?? openingOutcome(page);
  const rows = page.outcomes.data?.rows ?? [];
  const chosenRow = outcomeOf(rows, chosen) ?? rows[0] ?? null;
  const number = head ? marketNumber(head) : marketNumber(market);
  // The pair the live reads are asked with: a named outcome's trades and candles are its question's.
  const pair: Hip4MarketRef = head ? { kind: head.kind, id: head.id } : market;
  // The side names are said once: a question's sides are Yes and No, and the payout table's legend says it of the others.
  const gone = (page.result.data?.gone ?? []).flatMap((entry) => (entry.figure !== "sideNames" && GONE_TEXT[entry.figure] ? [GONE_TEXT[entry.figure]] : []));
  const chosenName = chosenRow ? (isolated ? sideName(chosenRow, 0) : outcomeName(chosenRow)) : "";

  const headNode = head ? (
    <ThisMarketPanel read={answer} />
  ) : (
    <MissingLine name="This market's figures" plural block={page.head} onRetry={retry} />
  );

  const unread = (name: string, plural: boolean, block: Block<unknown>) => <MissingLine name={name} plural={plural} block={block} onRetry={retry} />;

  let outcomesNode: ReactNode = null;
  if (!settled) {
    if (page.outcomes.data === null) outcomesNode = unread(isolated ? "The sides" : "The outcomes", true, page.outcomes);
    else if (!isolated) outcomesNode = <OutcomesPanel read={answer} chosen={chosen} onChoose={choose} />;
    else if (closed) {
      outcomesNode = (
        <StatusLine title="Sides">
          {chosenRow ? `${listText([sideName(chosenRow, 0), sideName(chosenRow, 1)])}. ` : ""}
          Closed, result not read: no price is shown after the closing time.
        </StatusLine>
      );
    } else if (chosenRow && !anyPrice(rows)) {
      // Nothing to put in a table: the two sides and why they have no price, on one line.
      outcomesNode = <StatusLine title="Sides">{`${listText([sideName(chosenRow, 0), sideName(chosenRow, 1)])}. ${noPriceLine(chosenRow.sides[0].price.reason)}`}</StatusLine>;
    } else outcomesNode = <SidesPanel read={answer} />;
  }

  const bookNode = chosenRow && (
    <BookPanel coin={chosenRow.sides[0].coin} name={chosenName} closed={closed} settled={chosenRow.settled} number={number} isolated={isolated} />
  );
  const historyNode = chosenRow && <HistoryPanel name={chosenName} number={number} isolated={isolated} onOff={setHistoryOff} />;

  /** One panel a row, each taking the whole width in Charts and in Tables; no node, no row. */
  const one = (key: string, kind: BoardPanel["kind"], node: ReactNode): BoardRow[] => (node ? [{ panels: [{ key, kind, size: "wide", node }] }] : []);
  const board: BoardRow[] = [
    ...one("head", "figures", headNode),
    ...(settled
      ? [
          ...one("result", "table", page.result.data === null ? unread("The result", false, page.result) : <PayoutPanel read={answer} />),
          // It stands for the history, the book and the trades: it is in every view.
          ...one(
            "gone",
            "mixed",
            page.result.data !== null && (
              <StatusLine title="Not served after settlement">
                {`${listText([...gone, "price history"]).replace(/^./, (first) => first.toUpperCase())}. Latest trades are not shown for a settled market.`}
              </StatusLine>
            )
          ),
        ]
      : [
          ...one("outcomes", "table", outcomesNode),
          ...one(
            "book-history",
            "mixed",
            chosenRow && (
              // The history beside the book; one under the other when the history is one line, or when the book only holds the
              // few orders left after the close: no hole is left beside the shorter of the two.
              <div className={cn("grid min-w-0 items-stretch gap-[var(--page-gut)]", view !== "both" || historyOff || closed || phone ? "grid-cols-1" : "grid-cols-[var(--col-side)_minmax(0,1fr)] [--col-side:400px] max-[1320px]:[--col-side:360px] max-[900px]:grid-cols-1")}>
                <TablePart>
                  <Folded title={closed ? "Orders left" : "Order book"} summary={chosenName}>
                    {bookNode}
                  </Folded>
                </TablePart>
                <ChartPart>
                  <Folded title="Trade price history" summary="Hourly trade prices, 14 days">
                    {historyNode}
                  </Folded>
                </ChartPart>
              </div>
            )
          ),
          // A history that is off or bare has nothing to draw sizes or hours from either.
          ...(chosenRow && !historyOff
            ? [
                {
                  variant: "halves",
                  panels: [
                    {
                      key: "trade-size",
                      kind: "chart",
                      node: (
                        <Folded title="Contracts per trade" summary="Contracts over trades, hour by hour">
                          <TradeSizePanel name={chosenName} number={number} isolated={isolated} />
                        </Folded>
                      ),
                    },
                    {
                      key: "day-hours",
                      kind: "chart",
                      node: (
                        <Folded title="When in the day" summary="Contracts by UTC hour">
                          <HourOfDayPanel name={chosenName} number={number} isolated={isolated} />
                        </Folded>
                      ),
                    },
                  ],
                } as const,
              ]
            : []),
          ...one(
            "trades",
            "table",
            <Folded title="Latest trades" summary="One line per trade, newest first">
              <TradesPanel market={pair} sideLabel={sideLabel} number={number} />
            </Folded>
          ),
          ...one(
            "rules",
            "table",
            page.rules.data === null ? (
              unread("The rules", true, page.rules)
            ) : (
              <Folded title="Rules" summary={page.rules.data.template?.label ?? "As written"}>
                <RulesPanel read={answer} />
              </Folded>
            )
          ),
        ]),
  ];

  return (
    <>
      {top}
      <ScreenOnly>
        <PanelStack>
          {hook.delisted && (
            <StatusLine title="No longer listed">Its result is not read yet. The figures below are the last ones read.</StatusLine>
          )}
          <CandlesProvider market={pair} outcomeId={chosenRow?.outcomeId ?? 0}>
            <PanelBoard rows={board} />
          </CandlesProvider>
          <Faq items={HIP4_MARKET_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          <Hip4MarketReport market={pair} page={page} outcomeId={chosenRow?.outcomeId ?? null} sideLabel={sideLabel} />
        </PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/hip4/question/<id>` and `/hip4/outcome/<id>`, under the Markets tab, in the view the server read from the address. */
export function Hip4MarketPage({ kind, initialView, initialShow }: { kind: Hip4MarketRef["kind"]; initialView: ViewMode; initialShow: PanelView }) {
  const params = useParams<{ id: string }>();
  const text = typeof params?.id === "string" ? params.id : "";
  if (!NUMBER.test(text)) {
    return (
      <ViewModeProvider initial={initialView}>
        <Top head={null} number={null} />
        <PanelStack>
          <StatusLine title="This is not a market number">
            A market number holds up to 9 digits. <ToMarkets />
          </StatusLine>
        </PanelStack>
      </ViewModeProvider>
    );
  }
  const id = Number(text);
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      {/* Keyed by the pair: another market starts from its own loading state, not from the last one's figures. */}
      <Hip4MarketBody key={`${kind}:${id}`} market={{ kind, id }} />
    </ViewModeProvider>
  );
}
