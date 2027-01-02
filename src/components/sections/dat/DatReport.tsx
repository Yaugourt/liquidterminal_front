"use client";

import type { ReactNode } from "react";
import { PageSection } from "@/components/common";
import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import type { DatOverview } from "@/services/dat";
import { createSourceList, ReportFigure, ReportWaiting } from "../perpetuals/shared/report-parts";
import { latestRows, statementRows, type StatementRow } from "./bits";
import { Quote, REPORT_CHANGE_COLUMNS, REPORT_COST_COLUMNS, REPORT_LATEST_COLUMNS, REPORT_MARKET_COLUMNS } from "./columns";
import { againstText, costGaps, CostLines } from "./CostPanel";
import { closeOverCost, costChart } from "./costs";
import { FoldTable, type FoldColumn } from "./FoldTable";
import { amountText, costEachText, dayText, daySpanText, isAbout, paceText, priceText, shareText, signedUsdText, supplyText, usdText } from "./format";
import { DelayChart, HeldCharts, joinedText, ValueLine } from "./HistoryPanels";
import { delays, heldHistory, longestPace, paces, valueHistory, type Pace } from "./history";
import { PaceBars, PaceTable } from "./PacePanel";
import { mixText } from "./panels";

interface Chapter {
  id: string;
  subject: string;
  title: string;
  text: string;
  figure: ReactNode;
}

const STAR = "* The day is not printed beside the figure: it comes from a footnote, from another line of the table, or from the release.";

/** Every sentence with its place and its document: prose, so a list and not a table. */
function Sentences({ rows }: { rows: readonly StatementRow[] }) {
  return (
    <ol className="text-[14px] leading-5">
      {rows.map((row) => (
        <li key={row.id} className="border-t border-border-subtle py-2.5 first:border-t-0 first:pt-0">
          <span className="block text-[13px] text-text-secondary">{`${row.company.ticker}, as of ${dayText(row.asOf)}`}</span>
          <span className="block"><Quote row={row} /></span>
          <span className="block text-[13px] text-text-secondary">
            {`${row.place}, in `}
            <a href={row.document.url} target="_blank" rel="noopener noreferrer" className="focus-ring underline underline-offset-2 hover:text-text-primary">{row.document.title}</a>
          </span>
          {row.note && <span className="block text-[13px] text-text-secondary">{`Note: ${row.note}`}</span>}
        </li>
      ))}
    </ol>
  );
}

export function DatReport({ data, onRetry }: { data: DatOverview; onRetry: () => void }) {
  const rows = statementRows(data);
  // Every sentence and every table of the sheet is made of statements: without one there is nothing to write.
  if (rows.length === 0) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="No statement to report" />;
  const latest = latestRows(rows);
  const { sum, market } = data;
  const sources = createSourceList();
  const documents = () => `Source ${sources.cite("documents", `Public documents of the companies, entered by hand by Liquid Terminal, last checked ${dayText(data.checkedOn)}. Each one is linked in the last chapter.`)}.`;
  let n = 0;
  let f = 0;
  const figureLabel = () => `Figure ${++f}`;
  const table = (caption: string, columns: readonly FoldColumn<StatementRow>[], shown: readonly StatementRow[], note: string) => (
    <ReportFigure label={`Table ${++n}`} caption={caption} note={note}>
      <FoldTable caption={caption} columns={columns} rows={shown} rowId={(row) => row.id} rowHeight={38} />
    </ReportFigure>
  );

  // The company with the most dated figures, one bar a day: bars, not a line, since no document says what it held in between.
  const daysOf = (id: string) => rows.filter((row) => row.companyId === id && row.change.kind !== "sameDay");
  const longest = data.companies.map(({ id }) => daysOf(id)).reduce<StatementRow[]>((best, one) => (one.length > best.length ? one : best), []);
  const figure = longest.length > 0 && (
    <ReportFigure label={figureLabel()} caption={`HYPE declared by ${longest[0].company.name}, at each day it gives`} note={`Bars from zero. ${documents()}`}>
      <RankBar
        caption={`HYPE declared by ${longest[0].company.name}`}
        head={["As of", "", "HYPE"]}
        rows={[...longest].reverse().map((row) => ({ id: row.id, label: dayText(row.asOf), segments: [{ value: row.hype, tone: "hip3" as const }], value: amountText(row) }))}
      />
    </ReportFigure>
  );

  const chapters: Chapter[] = [
    {
      id: "declared",
      subject: "What is declared",
      title: `${sum.companies} companies declare ${amountText(sum)} HYPE in their latest documents, dated ${daySpanText(sum.from, sum.to)}.`,
      text: `This is the sum of the latest statement of each company. ${mixText(data)}`,
      figure: table("The latest statement of each company", REPORT_LATEST_COLUMNS, latest, `"about": rounded or approximate in the document. ${STAR} ${documents()}`),
    },
  ];
  if (market.data && market.readAt !== null) {
    const { priceUsd, circulating, total } = market.data;
    const cite = `Source ${sources.cite("market", `Hyperliquid, HYPE/USDC spot mark price and HYPE supply, read ${formatReadTime(market.readAt, "stamp")}.`)}.`;
    chapters.push({
      id: "supply",
      subject: "Against the supply",
      title: `That is an estimated ${shareText(sum.shareOfCirculating)} of the circulating supply and ${usdText(sum.valueUsd)} at ${priceText(priceUsd)}.`,
      text: `The estimates put figures of past days against the supply and the price read now: ${supplyText(circulating)} HYPE in circulation, ${supplyText(total)} in all. Of the total supply, the sum is ${shareText(sum.shareOfTotal)}. A statement does not move with the price; its value does.`,
      figure: table("Declared HYPE against the supply, and its value", REPORT_MARKET_COLUMNS, latest, `Estimates. ${cite}`),
    });
  }
  const moved = rows.flatMap(({ change }) => (change.kind === "changed" ? [change.hype] : []));
  const [up, down, same] = [moved.filter((hype) => hype > 0).length, moved.filter((hype) => hype < 0).length, moved.filter((hype) => hype === 0).length];
  chapters.push({
    id: "changes",
    subject: "What changed",
    title: `Of ${moved.length} statements that follow another, ${up} give more HYPE, ${down} less and ${same} the same figure.`,
    text: `${rows.length} statements are listed, from ${dayText(rows[rows.length - 1].asOf)} to ${dayText(rows[0].asOf)}. A change is a figure minus the one of the previous day listed for the same company. It is computed to the unit only when both figures are exact; otherwise it is rounded and marked "about".`,
    figure: table("Every statement, the newest first", REPORT_CHANGE_COLUMNS, rows, `Same day: another document gives the figure kept for that day. ${STAR} ${documents()}`),
  });
  const held = heldHistory(data);
  if (held) {
    const moves = held.lines.map(({ company, stated }) => (stated.length > 1 ? `${company.ticker} from ${amountText(stated[0])} to ${amountText(stated[stated.length - 1])}` : `${company.ticker} gives one figure, ${amountText(stated[0])}`));
    chapters.push({
      id: "held",
      subject: "Company by company",
      title: `From the first figure listed to the latest: ${moves.join("; ")}.`,
      text: `The first figures are of ${held.lines.map(({ company, stated }) => `${dayText(stated[0].asOf)} for ${company.ticker}`).join(", ")}. A figure is drawn as held until the next one: what the company held in between is not known.`,
      figure: (
        <ReportFigure label={figureLabel()} caption={`HYPE stated by each company, ${daySpanText(held.days[0], held.days[held.days.length - 1])}`} note={`A dot is the day a figure is stated for; in grey, no figure since. Each scale is its own, from zero. ${documents()}`}>
          <HeldCharts held={held} height={404} />
        </ReportFigure>
      ),
    });
  }
  const pairs = paces(data);
  const bars = longestPace(data);
  if (pairs.length > 0) {
    const newest = bars ? bars[bars.length - 1] : pairs[0];
    const fastest = (bars ?? pairs).reduce((best, pair) => (Math.abs(pair.perDay) > Math.abs(best.perDay) ? pair : best));
    const rate = (pair: Pace) => `${isAbout(pair) ? "about " : ""}${paceText(pair)} HYPE a day`;
    chapters.push({
      id: "pace",
      subject: "How fast",
      title: `The holdings of ${newest.company.ticker} changed by ${rate(newest)} from ${daySpanText(newest.from, newest.to)}.`,
      text: `It is the change between two statements over the days between them, an average. The fastest for ${fastest.company.ticker} is ${rate(fastest)}, from ${daySpanText(fastest.from, fastest.to)}. A change can be a purchase, a sale or a reward: the figures do not say which.`,
      figure: (
        <div className="grid gap-8">
          {bars && (
            <ReportFigure label={figureLabel()} caption={`Change of the holdings of ${bars[0].company.name}, HYPE a day`} note={`Each bar is as wide as the time between two statements. ${documents()}`}>
              <PaceBars rows={bars} height={240} />
            </ReportFigure>
          )}
          <ReportFigure label={`Table ${++n}`} caption="Change between two statements, every company" note={`"about": from figures rounded in their document. ${documents()}`}>
            <PaceTable rows={pairs} />
          </ReportFigure>
        </div>
      ),
    });
  }
  const late = delays(data);
  if (late) {
    chapters.push({
      id: "delay",
      subject: "How late",
      title: `The middle statement is published ${late.median} days after the day its figure is for.`,
      text: `The longest wait is ${late.longest.days} days, for the figure of ${late.longest.row.company.ticker} as of ${dayText(late.longest.row.asOf)}. A document can also repeat the figure of an earlier day, which makes its wait longer. The latest figures of this page may already have changed.`,
      figure: (
        <ReportFigure label={figureLabel()} caption={`${late.rows.length} statements: day of the figure and day of the document`} note={`In grey the day the figure is for, in colour the day its document is published. ${documents()}`}>
          <DelayChart all={late} height={300} />
        </ReportFigure>
      ),
    });
  }
  const costs = rows.filter((row) => row.cost !== null);
  const latestCosts = latest.flatMap((row) => (row.cost?.perHypeUsd ? [`${costEachText(row.cost.perHypeUsd)} a HYPE`] : []));
  if (costs.length > 0) {
    chapters.push({
      id: "cost",
      subject: "Published cost",
      title: latestCosts.length > 0 ? `${latestCosts.length} of ${sum.companies} companies publish a cost with their latest figure: ${latestCosts.join(" and ")}.` : "No company publishes a cost with its latest figure.",
      text: "The cost is the one the company gives in the same document, for the whole amount. It is never recalculated here.",
      figure: table("Statements that come with a cost", REPORT_COST_COLUMNS, costs, documents()),
    });
  }
  const chart = costChart(data);
  if (chart && data.closes?.readAt) {
    const [first, last] = [chart.days[0], chart.days[chart.days.length - 1]];
    const cite = `Source ${sources.cite("closes", `Hyperliquid, daily candles of HYPE/USDC, read ${formatReadTime(data.closes.readAt, "stamp")}.`)}.`;
    chapters.push({
      id: "price",
      subject: "Price against cost",
      title: `The close of ${dayText(last)} is ${chart.lines.map((line) => `${againstText(closeOverCost(chart, line))} the cost of ${line.company.ticker}`).join(" and ")}.`,
      text: `HYPE closed at ${priceText(chart.closes[chart.closes.length - 1])} on ${dayText(last)}. ${chart.lines.map((line) => { const { asOf, perHypeUsd } = line.stated[line.stated.length - 1]; return `${line.company.ticker} states ${costEachText(perHypeUsd)} as of ${dayText(asOf)}`; }).join("; ")}. These costs are dated: what a company bought or sold since is not in them. ${costGaps(chart).map((text) => `${text}.`).join(" ")}`,
      figure: (
        <ReportFigure label={figureLabel()} caption={`Close of HYPE and stated costs, ${daySpanText(first, last)}`} note={`Dark line: the close. A dot is the day a cost is stated for; the line holds it until the next one. The scale does not start at zero. ${cite} ${documents()}`}>
          <CostLines chart={chart} height={260} />
        </ReportFigure>
      ),
    });
  }
  const value = valueHistory(data);
  if (value && data.closes?.readAt) {
    const last = value.days.length - 1;
    const cite = `Source ${sources.cite("closes", `Hyperliquid, daily candles of HYPE/USDC, read ${formatReadTime(data.closes.readAt, "stamp")}.`)}.`;
    chapters.push({
      id: "value",
      subject: "Value over time",
      title: `At the close of ${dayText(value.days[last])}, the declared HYPE is worth an estimated ${usdText(value.values[last])}.`,
      text: `The line adds the last figures stated by each day and prices them at the close of HYPE that day. Since ${dayText(value.days[0])}, the new figures account for ${signedUsdText(value.fromStatements)}, at the close of their day, and the price for ${signedUsdText(value.fromPrice)} on what was already declared. The highest day is ${dayText(value.highest.day)}, at ${usdText(value.highest.usd)}.${value.joined.length > 1 ? ` ${joinedText(value)}.` : ""}`,
      figure: (
        <ReportFigure label={figureLabel()} caption={`Declared HYPE at the daily close, ${daySpanText(value.days[0], value.days[last])}`} note={`Estimates. A dot is a day a figure is stated for: a jump there is a document, not the market. ${cite} ${documents()}`}>
          <ValueLine value={value} height={260} />
        </ReportFigure>
      ),
    });
  }
  chapters.push({
    id: "sentences",
    subject: "The sentences",
    title: "Every figure is carried by a sentence or a table line of its document.",
    text: "Each comes with its place and a link to the document, so that it can be checked there. A table line is written on one line.",
    figure: <Sentences rows={rows} />,
  });

  return (
    <PageSection className="space-y-0">
      <ReportSheet
        kicker="DAT"
        title={chapters[0].title}
        deck="What public companies say, in a document, that they hold in HYPE: as of which day, at which published cost, and what changed between two statements."
        readAt={new Date(market.readAt ?? Date.parse(data.checkedOn))}
        readLine={`Table checked ${dayText(data.checkedOn)}, ${market.readAt === null ? "price not read" : `price read ${formatReadTime(market.readAt, "stamp")}`}`}
        findings={chapters.map((c) => ({ id: `report-${c.id}`, text: c.title }))}
        figure={figure}
        sources={sources.list()}
      >
        {chapters.map((c, i) => (
          <ReportChapter key={c.id} id={`report-${c.id}`} n={i + 1} subject={c.subject} title={c.title} figure={c.figure}>
            <p>{c.text}</p>
          </ReportChapter>
        ))}
        <section aria-label="Method" className="mt-10 border-t-2 border-text-primary pt-5">
          <h3 className="mb-1 text-[15px] font-semibold leading-6">Method</h3>
          <p className="max-w-[72ch] text-[14px] leading-[22px] text-text-secondary">
            The table is kept by hand: a row is entered when a public document says the company holds the amount. Announced purchases, financings and programmes are not counted. The latest statement of a company is the one of the newest day, then of the newest document. Liquid staking tokens are counted as the company counts them. No wallet is compared: the documents read give no address.
          </p>
        </section>
      </ReportSheet>
    </PageSection>
  );
}
