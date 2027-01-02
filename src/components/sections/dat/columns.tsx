import { TipTitle } from "@/components/socle/RowTip";
import { NoData } from "../perpetuals/shared/checkup/NoData";
import { AmountCell, AsOf, ChangeCell, Company, DocumentLink, TwoLines, type StatementRow } from "./bits";
import type { FoldColumn } from "./FoldTable";
import { costEachText, costTotalText, shareText, usdText } from "./format";

export const NO_MARKET = "The HYPE price and supply could not be read";
const orNoData = (text: string) => text || <NoData reason={NO_MARKET} />;
const NOT_PUBLISHED = <span className="font-sans text-[12px] text-text-secondary">Not published</span>;

const company = (withMark: boolean): FoldColumn<StatementRow> => ({ id: "company", header: "Company", width: "minmax(0,1fr)", cell: (row) => <Company company={row.company} mark={withMark && row.latest ? "latest" : undefined} /> });
const declared: FoldColumn<StatementRow> = { id: "hype", header: "HYPE declared", width: "auto", numeric: true, phone: true, cell: (row) => <AmountCell amount={row} /> };
const asOf: FoldColumn<StatementRow> = { id: "asOf", header: "As of", width: "auto", phone: true, cell: (row) => <AsOf row={row} /> };
const change: FoldColumn<StatementRow> = { id: "change", header: "Change", width: "auto", numeric: true, cell: (row) => <ChangeCell change={row.change} /> };
const document: FoldColumn<StatementRow> = { id: "document", header: "Document", width: "auto", cell: (row) => <DocumentLink row={row} /> };
const circulating: FoldColumn<StatementRow> = { id: "circulating", header: "Of circulating, est.", width: "auto", numeric: true, cell: (row) => orNoData(shareText(row.company.shareOfCirculating)) };
const total: FoldColumn<StatementRow> = { id: "total", header: "Of total, est.", width: "auto", numeric: true, cell: (row) => orNoData(shareText(row.company.shareOfTotal)) };
const value: FoldColumn<StatementRow> = { id: "value", header: "Value, est.", width: "auto", numeric: true, cell: (row) => orNoData(usdText(row.company.valueUsd)) };
const held: FoldColumn<StatementRow> = { id: "held", header: "How held", width: "auto", cell: (row) => <span className="text-[13px] text-text-secondary">{row.heldAs ?? "Not said"}</span> };
/** What the company publishes, never computed: a price a HYPE, a total, or both. */
const cost: FoldColumn<StatementRow> = {
  id: "cost",
  header: "Published cost",
  width: "auto",
  numeric: true,
  cell: ({ cost: c }) => {
    if (!c) return NOT_PUBLISHED;
    const all = c.totalUsd === null ? null : `${costTotalText(c.totalUsd)} in all`;
    return c.perHypeUsd === null ? all : <TwoLines end sub={all}>{`${costEachText(c.perHypeUsd)} a HYPE`}</TwoLines>;
  },
};
export const PUBLISHED_COST = cost;
const place: FoldColumn<StatementRow> = { id: "place", header: "Where", width: "auto", foldOnly: true, cell: (row) => row.place };
const sentence: FoldColumn<StatementRow> = { id: "sentence", header: "What it says", width: "auto", foldOnly: true, cell: (row) => <Quote row={row} /> };
const note: FoldColumn<StatementRow> = { id: "note", header: "Note", width: "auto", foldOnly: true, cell: (row) => row.note };

/** The sentence between quotes; the line of a table as it is read. */
export function Quote({ row }: { row: StatementRow }) {
  return <>{row.sentenceIs === "sentence" ? `“${row.sentence}”` : `Table line: ${row.sentence}`}</>;
}

/** An image holds five of these columns: how the HYPE is held stays, since it says what the amount counts. */
const notInImage = (column: FoldColumn<StatementRow>): FoldColumn<StatementRow> => ({ ...column, captureHide: true });
export const HOLDING_COLUMNS: readonly FoldColumn<StatementRow>[] = [company(false), declared, asOf, held, notInImage(circulating), value, notInImage(cost), notInImage(document)];
export const STATEMENT_COLUMNS: readonly FoldColumn<StatementRow>[] = [company(true), declared, asOf, change, document, place, sentence, note];
export const REPORT_LATEST_COLUMNS: readonly FoldColumn<StatementRow>[] = [company(false), declared, asOf, held];
export const REPORT_MARKET_COLUMNS: readonly FoldColumn<StatementRow>[] = [company(false), { ...circulating, phone: true }, total, { ...value, phone: true }];
export const REPORT_CHANGE_COLUMNS: readonly FoldColumn<StatementRow>[] = [company(true), declared, asOf, change, document];
/** Beside a cost a phone has no room for a date column: the date takes the place of the company's name, under the ticker. */
const companyAndDay: FoldColumn<StatementRow> = {
  ...company(false),
  cell: (row) => (
    <Company
      company={row.company}
      sub={
        <>
          <span className="max-[760px]:hidden">{row.company.name}</span>
          <span className="min-[761px]:hidden"><AsOf row={row} /></span>
        </>
      }
    />
  ),
};
export const REPORT_COST_COLUMNS: readonly FoldColumn<StatementRow>[] = [companyAndDay, { ...asOf, phone: false }, { ...cost, phone: true }, document];

/** The sentence of a row on hover: the Report prints them all, a phone has them in the fold. */
export function statementTip(row: StatementRow) {
  return (
    <span className="grid gap-1">
      <TipTitle>{`${row.document.form}, ${row.place}`}</TipTitle>
      <span><Quote row={row} /></span>
      {row.note && <span className="text-text-secondary">{row.note}</span>}
    </span>
  );
}
