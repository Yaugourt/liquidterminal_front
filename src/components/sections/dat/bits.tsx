import type { ReactNode } from "react";
import type { Amount, DatCompany, DatOverview, DatStatement } from "@/services/dat";
import { cn } from "@/lib/utils";
import { changeWords, dayText, daysText, digitsText, isAbout, signedDigits } from "./format";

/** A statement with its company and the age past which it is marked. */
export interface StatementRow extends DatStatement {
  company: DatCompany;
  isOld: boolean;
}
export function statementRows(data: DatOverview): StatementRow[] {
  const companies = new Map(data.companies.map((company) => [company.id, company]));
  return data.statements.flatMap((row) => {
    const company = companies.get(row.companyId);
    return company ? [{ ...row, company, isOld: row.ageDays > data.oldAfterDays }] : [];
  });
}
/** The latest statement of each company, the largest first. */
export const latestRows = (rows: readonly StatementRow[]) => rows.filter((row) => row.latest).sort((a, b) => b.hype - a.hype);

/** "about 38.9M": the word in the quiet ink, so that the digits of a column line up. */
export function AmountCell({ amount, signed = false }: { amount: Amount; signed?: boolean }) {
  return (
    <span className="whitespace-nowrap">
      {isAbout(amount) && <span className="font-sans text-[12px] text-text-secondary">about </span>}
      {signed ? signedDigits(amount) : digitsText(amount)}
    </span>
  );
}
export function ChangeCell({ change }: { change: DatStatement["change"] }) {
  const words = changeWords(change);
  return change.kind !== "changed" || words ? <span className="font-sans text-[12px] text-text-secondary">{words}</span> : <AmountCell amount={change} signed />;
}

/** A cell of two lines: what is read first, and a quiet line under it. The image of a panel has room for one line a row: it keeps the first. */
export function TwoLines({ children, sub, end = false }: { children: ReactNode; sub: ReactNode; end?: boolean }) {
  return (
    <span className={cn("flex flex-col", end && "items-end")}>
      <span className="leading-[18px]">{children}</span>
      <span data-capture-hide className="text-[12px] leading-4 text-text-secondary">{sub}</span>
    </span>
  );
}

/** The as-of day and its age. The star: the document does not print the day beside the figure. */
export function AsOf({ row }: { row: StatementRow }) {
  return (
    <TwoLines sub={<span className={cn(row.isOld && "text-warning")}>{daysText(row.ageDays)}</span>}>
      <span className="whitespace-nowrap">{`${dayText(row.asOf)}${row.asOfFrom === "stated" ? "" : "*"}`}</span>
    </TwoLines>
  );
}

export function DocumentLink({ row }: { row: DatStatement }) {
  return (
    <TwoLines sub={<span className="whitespace-nowrap">{dayText(row.publishedOn)}</span>}>
      <a href={row.document.url} target="_blank" rel="noopener noreferrer" title={row.document.title} className="focus-ring whitespace-nowrap rounded-[2px] text-text-primary underline decoration-text-tertiary underline-offset-[3px] hover:decoration-text-primary">
        {row.document.form}
      </a>
    </TwoLines>
  );
}

/** The ticker, the name of the company under it, and a mark. */
export function Company({ company, mark, sub }: { company: DatCompany; mark?: string; sub?: ReactNode }) {
  return (
    <span className="flex min-w-0 flex-col max-[760px]:whitespace-normal">
      <span className="flex flex-wrap items-center gap-x-1.5 font-medium leading-[18px]">
        {company.ticker}
        {mark && <em className="rounded-[3px] border border-border-subtle px-1 text-[12px] font-normal not-italic leading-4 text-text-secondary">{mark}</em>}
      </span>
      <span data-capture-hide className="text-[12px] leading-4 text-text-secondary">{sub ?? company.name}</span>
    </span>
  );
}
