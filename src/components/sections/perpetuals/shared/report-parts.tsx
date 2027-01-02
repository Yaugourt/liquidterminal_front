import type { ReactNode } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Legend } from "@/components/socle/Legend";
import { StillTrying } from "@/components/socle/PanelStates";
import { RankBar } from "@/components/socle/RankBar";
import type { ReportSource } from "@/components/socle/ReportSheet";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { MarketRow } from "@/services/perps";

/** The pieces the Reports of the Perpetuals tabs are built from. */

/** One chapter of a Report, as text: the figure is drawn by the component from the same data. */
export interface ChapterText<Id extends string = string> {
  /** Anchor, and the key of the figure the component draws. */
  id: Id;
  subject: string;
  /** The finding: a full sentence that is also the chapter title and a line of the contents. */
  title: string;
  /** The prose under the title. */
  text: string;
  /** The part of the page it opens (the Report keeps the four questions, in the order of the screen). */
  part?: string;
}

/** A figure or a table of a chapter: its numbered caption, the drawing, and a note. */
export function ReportFigure({ label, caption, note, children }: { label: string; caption: string; note: ReactNode; children: ReactNode }) {
  return (
    <figure>
      <figcaption className="border-t-2 border-text-primary py-3 text-[15px] font-semibold leading-[22px]">
        <span className="mr-2 text-brand">{label}</span>
        {caption}
      </figcaption>
      {/* Two tables in one figure stand apart: the second one's head never sits on the first one's last row. */}
      <div className="flex flex-col gap-6">{children}</div>
      <p className="mt-2 text-[13px] leading-5 text-text-tertiary">{note}</p>
    </figure>
  );
}

/** The two colours of a native / HIP-3 drawing, named under it. */
export const NATIVE_HIP3_LEGEND = (
  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] leading-5 text-text-secondary">
    <Legend items={[{ label: "Native", tone: "native" }, { label: "HIP-3", tone: "hip3" }]} />
  </div>
);

/** Whether a market id is a native or a HIP-3 market (`dex:NAME`). */
export const nativeHip3 = (id: string) => (id.includes(":") ? ("hip3" as const) : ("native" as const));

/** A ranking of markets by one measure, on paper. */
export function ReportRanking({ rows, measure, caption }: { rows: readonly MarketRow[]; measure: "volume" | "oi"; caption: string }) {
  return (
    <RankBar
      caption={caption}
      head={["Market", "", measure === "volume" ? "24h volume" : "Open interest"]}
      rows={rows.map((row) => {
        const value = measure === "volume" ? row.volume24hUsd : row.oiUsd;
        return { id: row.id, label: <MarketName id={row.id} />, segments: [{ value: value ?? 0, tone: nativeHip3(row.id) }], value: formatUsdFigure(value) };
      })}
    />
  );
}

/** A table on paper: the dense table of the screen at the height of a line of text. */
export function ReportTable<T>({ caption, columns, rows, rowId }: { caption: string; columns: DataTableColumn<T>[]; rows: readonly T[]; rowId: (row: T) => string }) {
  // What a row is and its first figure always stay; the columns after them fold into the rows when the Report is narrower than the table.
  // A column that may shrink to nothing ("minmax(0,1fr)") keeps at least its text, so a label never runs under the next column: the fold makes the room instead.
  const sized = columns.map((column) => (column.width.startsWith("minmax(0,") ? { ...column, width: column.width.replace("minmax(0,", "minmax(max-content,") } : column));
  return <DataTable caption={caption} rowHeight={30} columns={sized} rows={rows} rowId={rowId} phoneColumns={columns.slice(0, 2).map((column) => column.id)} />;
}

/** The first column of a table of markets. */
export const marketColumn = <T extends { id: string }>(): DataTableColumn<T> => ({ id: "market", header: "Market", width: "minmax(0,1fr)", cell: (row) => <MarketName id={row.id} /> });

/** The `, read 7 Dec 01:31 UTC` clause of a source, or nothing when the source carries no read time. */
export const readNote = (ms: number | null | undefined) => (ms == null || !Number.isFinite(ms) ? "" : `, read ${formatReadTime(ms, "stamp")}`);

/**
 * The numbered sources of a Report. Numbers are given in the order the sources are first cited, so the
 * list never has a gap: `cite` returns the number of a source (adding it the first time), `list` is the
 * notes at the end of the sheet.
 */
export function createSourceList() {
  const sources: ReportSource[] = [];
  const numbers = new Map<string, number>();
  return {
    cite(key: string, label: string): number {
      const known = numbers.get(key);
      if (known !== undefined) return known;
      sources.push({ n: sources.length + 1, label });
      numbers.set(key, sources.length);
      return sources.length;
    },
    list: (): ReportSource[] => sources,
  };
}

/** The Report before any answer: a short line while it loads, or the failure with its retry. */
export function ReportWaiting({ failed, onRetry, loadingText = "Reading the figures", failedText = "The Report could not be read" }: { failed: boolean; onRetry: () => void; loadingText?: string; failedText?: string }) {
  return (
    <div role="status" className="flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-panel bg-surface text-[14px] text-text-secondary">
      <span>{failed ? failedText : loadingText}</span>
      {failed && <StillTrying retry={onRetry} />}
      {failed && (
        <button type="button" onClick={onRetry} className="focus-ring inline-flex h-8 items-center rounded-control border border-border-strong px-3 text-[13px] font-medium text-text-primary hover:bg-surface-2">
          Retry
        </button>
      )}
    </div>
  );
}
