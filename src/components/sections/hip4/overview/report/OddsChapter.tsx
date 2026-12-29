import type { ReactNode } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import type { Hip4OddsData, Hip4OddsKey, Hip4OddsLine } from "@/services/hip4/odds-moves";
import type { Block } from "@/services/perps/types";
import { readNote } from "../../../perpetuals/shared/report-parts";
import { MarketLink } from "../../shared/MarketLink";
import { oddsText, outcomeName, pointsText, WINDOW_WORDS, WINDOWS } from "../odds-model";

/* The chapter of the Report on the odds that moved. */

const COLUMNS: DataTableColumn<Hip4OddsLine>[] = [
  {
    id: "outcome",
    header: "Outcome",
    width: "minmax(0,1fr)",
    cell: (line) => (
      <span className="flex min-w-0 flex-col max-[760px]:max-w-[200px]" title={line.name ? `${outcomeName(line)}, ${line.title}` : outcomeName(line)}>
        <MarketLink market={{ kind: line.marketKind, id: line.marketId }} className="truncate leading-[18px]">
          {outcomeName(line)}
        </MarketLink>
        {line.name !== null && <span className="truncate text-[12px] leading-4 text-text-secondary">{line.title}</span>}
      </span>
    ),
  },
  {
    id: "move",
    header: "Change",
    width: "minmax(116px,auto)",
    numeric: true,
    cell: (line) => (
      <span className="flex flex-col items-end">
        <span className="leading-[18px]">{pointsText(line.first, line.last)}</span>
        <span className="text-[12px] leading-4 text-text-secondary">{`${oddsText(line.first)} to ${oddsText(line.last)}`}</span>
      </span>
    ),
  },
];

export interface OddsChapter {
  subject: string;
  title: string;
  text: string;
  caption: string;
  source: string;
  figure: ReactNode;
}

const drawn = (data: Hip4OddsData, key: Hip4OddsKey) => data.windows[key].lines.length > 0;

/** The chapter, or null while no window has a line: the Report writes only what has figures. */
export function oddsChapter(block: Block<Hip4OddsData> | null): OddsChapter | null {
  const data = block?.data;
  const keys = data ? WINDOWS.map((entry) => entry.value).filter((key) => drawn(data, key)) : [];
  if (!block || !data || keys.length === 0) return null;
  const first = keys[0];
  const top = data.windows[first].lines[0];
  return {
    subject: "Odds that moved",
    title: `The largest move of the odds over ${WINDOW_WORDS[first]} is ${pointsText(top.first, top.last)}, from ${oddsText(top.first)} to ${oddsText(top.last)}.`,
    text: "Odds are the mid price of an outcome, read once an hour and kept by Liquid Terminal. The outcomes listed are still open and moved the most between the first and the last reading of the window. A mid is a price, not a result.",
    caption: "The largest moves of the odds",
    source: `Hyperliquid, mid prices of the outcomes, recorded hourly by Liquid Terminal${readNote(block.readAt)}.`,
    figure: (
      <>
        {keys.map((key) => (
          <div key={key}>
            <p className="mb-1 text-[13px] font-semibold text-text-primary">{`Over ${WINDOW_WORDS[key]}`}</p>
            {/* Both columns stay on a phone: the change is what the table is for. */}
            <DataTable caption={`The largest moves of the odds over ${WINDOW_WORDS[key]}`} columns={COLUMNS} rows={data.windows[key].lines} rowId={(line) => String(line.outcomeId)} rowHeight={38} phoneColumns={["outcome", "move"]} />
          </div>
        ))}
      </>
    ),
  };
}
