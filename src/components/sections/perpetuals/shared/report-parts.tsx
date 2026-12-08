import type { ReactNode } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Legend } from "@/components/socle/Legend";
import { RankBar } from "@/components/socle/RankBar";
import type { ReportSource } from "@/components/socle/ReportSheet";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { MarketRow } from "@/services/perps";

/** The pieces the Reports of the Perpetuals tabs are built from. */

/** A figure or a table of a chapter: its numbered caption, the drawing, and a note. */
export function ReportFigure({ label, caption, note, children }: { label: string; caption: string; note: ReactNode; children: ReactNode }) {
  return (
    <figure>
      <figcaption className="border-t-2 border-text-primary py-3 text-[15px] font-semibold leading-[22px]">
        <span className="mr-2 text-brand">{label}</span>
        {caption}
      </figcaption>
      {children}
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
  return <DataTable caption={caption} rowHeight={30} columns={columns} rows={rows} rowId={rowId} />;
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
