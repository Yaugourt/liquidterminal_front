import { cn } from "@/lib/utils";
import type { CatalogueIndex, IndexState } from "@/services/projects";
import { changeText } from "../../hip3/shared/labels";
import { Gap } from "./Gap";
import { GAP_TEXT, GAP_TITLE, usdText } from "./labels";

/** The written reason of a row without a figure of the index. */
export const STATE_TEXT: Record<Exclude<IndexState, "figures">, { text: string; title: string }> = {
  not_linked: { text: "not linked", title: "No key to the third-party index is typed on this row: no figure is attached" },
  under_floor: { text: "under $1,000", title: "The index gives a value under $1,000 on Hyperliquid: not shown" },
  not_reported: { text: "not reported", title: "The row is linked, but the index gives no value on Hyperliquid for it" },
  not_read: { text: "not read", title: "The third-party index could not be read: its figures will come back on the next read" },
};

/** The value on Hyperliquid with the fees under it, or a dash and the reason, written in the cell. */
export function IndexCell({ index, align = "right" }: { index: CatalogueIndex; align?: "right" | "left" }) {
  if (index.state !== "figures") {
    const reason = STATE_TEXT[index.state];
    return <Gap text={reason.text} title={reason.title} />;
  }
  return (
    <span className={cn("flex flex-col leading-[18px]", align === "right" ? "items-end" : "items-start")}>
      <span className="mono">{usdText(index.hlTvl)}</span>
      <span className="text-[12px] leading-4 text-text-secondary">
        {index.fees24h === null ? <Gap text="fees not reported" title={GAP_TITLE.not_reported} /> : <span className="mono">{`${usdText(index.fees24h)} fees 24h`}</span>}
      </span>
    </span>
  );
}

/** The change over 7 days, or its reason; a row without index figures has no change either, and says so. */
export function ChangeCell({ index }: { index: CatalogueIndex }) {
  if (index.state !== "figures") return <Gap text="no figure" title={STATE_TEXT[index.state].title} />;
  if (index.change7d === null) {
    const gap = index.change7dGap ?? "not_reported";
    return <Gap text={GAP_TEXT[gap]} title={GAP_TITLE[gap]} />;
  }
  return <span className={cn("mono", index.change7d < 0 ? "text-down" : index.change7d > 0 ? "text-up" : undefined)}>{changeText(index.change7d)}</span>;
}
