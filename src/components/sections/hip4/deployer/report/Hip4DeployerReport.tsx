"use client";

import { useMemo, type ReactNode } from "react";
import { PageSection } from "@/components/common";
import { DataTable } from "@/components/socle/DataTable";
import { BarCell } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4DeployerMarket, Hip4DeployerPage } from "@/services/hip4";
import { createSourceList, readNote, ReportFigure, ReportWaiting } from "../../../perpetuals/shared/report-parts";
import { track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { pctText } from "../../../hip3/shared/labels";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { DeployerAddress } from "../../deployers/cells";
import { permissionText, WHY } from "../../deployers/labels";
import { deployerLabel } from "../../shared/DeployerName";
import { MarketLink } from "../../shared/MarketLink";
import { closesText, collateralText, contractsText, untilText } from "../../shared/labels";
import { NO_CLOSE_DATE, permissionShort } from "../labels";
import { addressLines, marketId, oldestReadAt, pricedCount, sortMarkets, type AddressLine } from "../model";
import { PriceLine } from "../panels/cells";
import { buildHip4DeployerReport, REPORT_ANCHORS, REPORT_MARKETS } from "./model";

const sourceList = (sources: readonly number[]) => (sources.length < 2 ? sources.join("") : `${sources.slice(0, -1).join(", ")} and ${sources[sources.length - 1]}`);
/** A note ends on its sources, held together so a number is never left alone on the last line. */
const chapterNote = (text: string, sources: readonly number[]) => `${text} ${`Source${sources.length > 1 ? "s" : ""} ${sourceList(sources)}.`.replaceAll(" ", "\u00a0")}`.trim();

/** A market's title on paper, whole, on as many lines as it takes. */
const fullTitle = (row: Hip4DeployerMarket) => (
  <MarketLink market={row} className="block break-words text-[13px] leading-[18px]">
    {row.title}
  </MarketLink>
);

/** A figure inside an entry's line of figures. */
const strong = (text: string) => <b className="mono whitespace-nowrap text-[13px] font-medium text-text-primary">{text}</b>;

/** The dash of a figure that was not read, with its reason in words. */
const missing = (why: { reason: string; words: string }) => (
  <>
    <NoData reason={why.reason} />
    {` ${why.words}`}
  </>
);

/** When a market closes, in a line: the date, then how long after the read, or the back's "awaiting settlement". */
function closing(row: Hip4DeployerMarket, readAt: number | null): ReactNode {
  if (row.closesAt === null || row.closesKey === null) return missing(NO_CLOSE_DATE);
  const sub = row.status === "awaiting" ? "awaiting settlement" : readAt !== null ? `in ${untilText(row.closesAt, readAt)}` : null;
  return (
    <>
      {strong(closesText(row.closesAt, readAt))}
      {" UTC"}
      {sub !== null && (
        <>
          {" · "}
          <span className="whitespace-nowrap">{sub}</span>
        </>
      )}
    </>
  );
}

/**
 * Table 1: the listed markets with their collateral, their closing, their last price, and their contracts when no figure
 * drew them. Written as entries rather than columns: a sheet's width cannot hold a long title beside the figures, and a
 * title is never cut on paper. The figures follow in one line that wraps, so ten entries stay a short column.
 */
function MarketsTable({ rows, readAt, contracts }: { rows: readonly Hip4DeployerMarket[]; readAt: number | null; contracts: boolean }) {
  const priced = pricedCount(rows) > 0;
  return (
    <ol data-report-markets aria-label="Its open markets with the most contracts">
      {rows.map((row) => (
        <li key={marketId(row)} className="border-t border-border-subtle py-2">
          {fullTitle(row)}
          <p className="mt-0.5 text-[12px] leading-[18px] text-text-secondary">
            {contracts && (
              <>
                {"Contracts, 24h "}
                {row.contracts24h === null ? missing(WHY.contracts) : strong(contractsText(row.contracts24h))}
                {" · "}
              </>
            )}
            {"Collateral "}
            {row.collateralUsdc === null ? missing(WHY.collateral) : strong(collateralText(row.collateralUsdc))}
            {" · Closes "}
            {closing(row, readAt)}
          </p>
          {priced && <PriceLine row={row} readAt={readAt} />}
        </li>
      ))}
    </ol>
  );
}

/** Table 2: the delegated addresses and their permissions, the ones an address does not hold written in words. */
function DelegationsTable({ lines }: { lines: readonly AddressLine[] }) {
  const columns = useMemo(
    (): Array<FitColumn<AddressLine>> => [
      { id: "address", header: "Address", width: track(132, true), need: 132, fold: 0, cell: (line) => <DeployerAddress row={{ address: line.address, inRegistry: true }} /> },
      {
        id: "rights",
        header: "Permissions",
        width: "minmax(150px,2fr)",
        need: 150,
        fold: 0,
        cell: (line) => (
          <span className="line-clamp-2 min-w-0 whitespace-normal text-[13px] leading-4" title={line.held.map(permissionText).join(", ")}>
            {line.notHeld.length === 0 ? "Every permission" : `Not held: ${line.notHeld.map((permission) => permissionShort(permission, permissionText(permission))).join(", ")}`}
          </span>
        ),
      },
    ],
    [],
  );
  return <DataTable caption="Delegated addresses and their permissions" columns={columns} rows={lines} rowId={(line) => line.address} rowHeight={38} />;
}

/**
 * Figure 1: the listed markets by their contracts, each with its part of the deployer's contracts. The title has a line of
 * its own above the bar: titles that start alike (the matches of one league) stay told apart.
 */
function ContractsFigure({ rows, total }: { rows: readonly Hip4DeployerMarket[]; total: number }) {
  return (
    <ol data-report-figure aria-label="Contracts traded in 24 hours, by market">
      {rows.map((row) => {
        const value = row.contracts24h ?? 0;
        return (
          <li key={marketId(row)} className="border-t border-border-subtle py-1.5">
            {fullTitle(row)}
            <div className="flex items-center gap-3">
              <BarCell segments={value / total >= 0.01 ? [{ value, tone: "hip3" as const }] : []} max={total} className="flex-1" />
              <span className="mono w-16 shrink-0 text-right text-[13px] leading-5">{contractsText(value)}</span>
              <span className="mono w-11 shrink-0 text-right text-[12px] leading-5 text-text-secondary">{pctText(value / total)}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * The Report of the page of one deployer: the same page written on paper, from the answer the screen already holds (no
 * second read). A title, the findings, its markets by contracts beside them, the table of its markets, who may act for it,
 * then the method and the numbered sources. A block that was not read leaves its chapter unwritten.
 */
export function Hip4DeployerReport({ page, onRetry }: { page: Hip4DeployerPage; onRetry: () => void }) {
  const model = useMemo(() => buildHip4DeployerReport(page), [page]);
  const readAt = oldestReadAt(page);
  if (model === null || readAt === null) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="No figure of this deployer to report" />;

  const head = page.head.data;
  const listed = sortMarkets(page.markets.data?.rows ?? [], "contracts").slice(0, REPORT_MARKETS);
  const total = head?.contracts24h ?? null;
  const drawFigure = total !== null && total > 0 && listed.length > 0 && listed.every((row) => row.contracts24h !== null);

  const sources = createSourceList();
  const listSource = () => sources.cite("list", `Hyperliquid, registry of deployers, outcome markets and delegations, read through Liquid Terminal${readNote(page.asOf.marketsAt)}.`);
  const contextsSource = () => sources.cite("contexts", `Hyperliquid, 24 hour volume and tokens in circulation of each outcome, read through Liquid Terminal${readNote(page.asOf.contextsAt)}.`);
  const tradesSource = () => sources.cite("trades", "Hyperliquid, the trades of the outcome markets as Liquid Terminal sees them; each price carries its own age.");
  const hasContexts = listed.some((row) => row.contracts24h !== null || row.collateralUsdc !== null);

  let figure: ReactNode;
  if (drawFigure && total !== null) {
    figure = (
      <ReportFigure
        label="Figure 1"
        caption={`Contracts traded in 24 hours, ${listed.length < (head?.marketsOpen ?? 0) ? `its ${formatCount(listed.length)} markets with the most` : "by market"}`}
        note={chapterNote("Contracts, not dollars. A share is of the deployer's contracts; no bar is drawn under 1%.", [listSource(), contextsSource()])}
      >
        <ContractsFigure rows={listed} total={total} />
      </ReportFigure>
    );
  }

  let table = 0;
  const drawn = model.chapters.map((chapter) => {
    if (chapter.id === "markets") {
      const cited = [listSource(), ...(hasContexts ? [contextsSource()] : []), ...(pricedCount(listed) > 0 ? [tradesSource()] : [])];
      return {
        chapter,
        figure: (
          <ReportFigure
            label={`Table ${++table}`}
            caption="Its open markets with the most contracts"
            note={chapterNote(drawFigure ? "In the order of Figure 1, which gives their contracts." : "", cited)}
          >
            <MarketsTable rows={listed} readAt={page.markets.readAt} contracts={!drawFigure} />
          </ReportFigure>
        ),
      };
    }
    const delegations = page.delegations.data;
    const lines = delegations ? addressLines(delegations) : [];
    // The key to the short names is written only when one of them is.
    const key = lines.some((line) => line.notHeld.length > 0) ? "Register outcome: an isolated one. Add outcome: to a question." : "";
    return {
      chapter,
      figure: delegations ? (
        <ReportFigure label={`Table ${++table}`} caption="Delegated addresses and their permissions" note={chapterNote(key, [listSource()])}>
          <DelegationsTable lines={lines} />
        </ReportFigure>
      ) : undefined,
    };
  });
  // The findings and the method rest on the registry and the list, even when no chapter is written.
  listSource();

  return (
    <PageSection className="space-y-0">
      <ReportSheet kicker={`HIP-4 · Deployer ${deployerLabel(page.deployer)}`} title={model.title} deck={model.deck} readAt={new Date(readAt)} findings={model.findings} figure={figure} sources={sources.list()}>
        {drawn.map(({ chapter, figure: body }, index) => (
          <div key={chapter.id}>
            {chapter.part && <h2 className="mt-12 text-[22px] font-semibold leading-7">{chapter.part}</h2>}
            <ReportChapter id={REPORT_ANCHORS[chapter.id]} n={index + 1} subject={chapter.subject} title={chapter.title} figure={body}>
              <p>{chapter.text}</p>
            </ReportChapter>
          </div>
        ))}
        <section id={REPORT_ANCHORS.method} aria-label="Method" className="mt-10 grid scroll-mt-24 grid-cols-[56px_minmax(0,1fr)] gap-x-10 border-t-2 border-text-primary pt-5 max-[900px]:grid-cols-1">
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
