import { PageSection } from "@/components/common";
import { ReportChapter, ReportSheet } from "../ReportSheet";

/** Fixed reading time of the demo sheet: it stands for a page's data, not for now. */
const DEMO_READ_AT = new Date(Date.UTC(2026, 10, 21, 9, 43, 25));

const DEMO_ROWS: ReadonlyArray<{ label: string; value: string; share: number }> = [
  { label: "Market A", value: "$7.43B", share: 100 },
  { label: "Market B", value: "$2.51B", share: 34 },
  { label: "Market C", value: "$1.14B", share: 15 },
];

/** A small bar list standing for a figure. */
function DemoFigure({ caption }: { caption: string }) {
  return (
    <figure>
      <figcaption className="border-t-2 border-text-primary py-3 text-[15px] font-semibold leading-[22px]">{caption}</figcaption>
      <ul>
        {DEMO_ROWS.map((row) => (
          <li key={row.label} className="flex items-center gap-3 border-t border-border-subtle py-2 text-[13px]">
            <span className="w-[88px] shrink-0">{row.label}</span>
            <span className="min-w-0 flex-1">
              <span className="block h-1.5 bg-text-primary" style={{ width: `${row.share}%` }} />
            </span>
            <span className="mono w-[72px] shrink-0 text-right">{row.value}</span>
          </li>
        ))}
      </ul>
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
          figure={<DemoFigure caption="Figure 3. The figure of the second chapter" />}
        >
          <p>On a phone the number, the title, the prose and the figure stack in one column. In print the sheet is alone on the page.</p>
        </ReportChapter>
      </ReportSheet>
    </PageSection>
  );
}
