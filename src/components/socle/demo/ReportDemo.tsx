"use client";

import { PageSection } from "@/components/common";
import { formatMarketPrice, formatPct, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { DataTable } from "../DataTable";
import { MarketName } from "../DexTag";
import { RankBar } from "../RankBar";
import { ReportChapter, ReportSheet } from "../ReportSheet";
import { Spark } from "../Spark";
import { DEMO_MARKETS, DEMO_SPARKS } from "./panel-demo-data";

/** Fixed reading time of the demo sheet: it stands for a page's data, not for now. */
const DEMO_READ_AT = new Date(Date.UTC(2026, 10, 21, 9, 43, 25));

/** A ranking and a table of the data panels, drawn on paper: the same pieces, the paper values of the tokens. */
function DemoFigure({ caption, table = false }: { caption: string; table?: boolean }) {
  return (
    <figure>
      <figcaption className="border-t-2 border-text-primary py-3 text-[15px] font-semibold leading-[22px]">{caption}</figcaption>
      {table ? (
        <DataTable
          caption={caption}
          rowHeight={30}
          rowId={(market) => market.id}
          rows={DEMO_MARKETS.slice(0, 5)}
          columns={[
            { id: "market", header: "Market", width: "minmax(0,1fr)", cell: (market) => <MarketName id={market.id} /> },
            { id: "price", header: "Price", width: "88px", numeric: true, cell: (market) => formatMarketPrice(market.price) },
            { id: "spark", header: "7d", width: "48px", cell: (market) => <Spark values={DEMO_SPARKS[market.id]} label={`${market.id} 7 day price`} /> },
            { id: "change", header: "24h", width: "72px", numeric: true, cell: (market) => formatPct(market.change24h, { signed: true, decimals: 2 }) },
          ]}
        />
      ) : (
        <RankBar
          caption={caption}
          head={["Market", "", "24h volume"]}
          rows={DEMO_MARKETS.slice(0, 3).map((market) => ({
            id: market.id,
            label: <MarketName id={market.id} />,
            segments: [{ value: market.volume, tone: market.id.includes(":") ? "hip3" : "native" }],
            value: formatUsdFigure(market.volume),
          }))}
        />
      )}
      <p className="mt-2 text-[13px] leading-5 text-text-tertiary">Demo data.</p>
    </figure>
  );
}

/** Block 4 of the demo page: a short Report with two chapters, shown in Report mode only. */
export function ReportDemo() {
  return (
    <PageSection className="space-y-0">
      <ReportSheet
        kicker="Socle · Demo"
        title="A demo Report: the sheet, two chapters and its sources"
        deck="Static demo content, written to show the layout of a Report. Nothing on this sheet is a reading of real data."
        readAt={DEMO_READ_AT}
        findings={[
          { id: "demo-first", text: "The first chapter shows a number, a title, prose and a figure." },
          { id: "demo-second", text: "The second chapter shows the same layout again, and the contents list links to both." },
        ]}
        figure={<DemoFigure caption="Figure 1. The demo figure of the title block" />}
        sources={[
          { n: 1, label: "Demo source, not a real reading" },
          { n: 2, label: "Liquid Terminal design system, the Report rules"},
        ]}
      >
        <ReportChapter
          id="demo-first"
          n={1}
          subject="Demo subject"
          title="The first chapter is a headline that says it all"
          figure={<DemoFigure caption="Figure 2. The figure of the first chapter" />}
        >
          <p>The prose of a chapter sits under its title, in the secondary ink. The figure that backs it stands in the right-hand column.</p>
        </ReportChapter>
        <ReportChapter
          id="demo-second"
          n={2}
          subject="Another demo subject"
          title="The second chapter repeats the layout"
          figure={<DemoFigure caption="Figure 3. The figure of the second chapter, a table" table />}
        >
          <p>On a phone the number, the title, the prose and the figure stack in one column. In print the sheet is alone on the page.</p>
        </ReportChapter>
      </ReportSheet>
    </PageSection>
  );
}
