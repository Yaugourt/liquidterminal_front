"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Activity, Hip4ActivitySizes } from "@/services/hip4";
import { pctText } from "../../../hip3/shared/labels";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { contractsText, REASON } from "../../shared/labels";
import { TwoShareBars } from "../../shared/TwoShareBars";
import { SIZE_FLOOR, sizeShares } from "../charts-model";
import { durationText, sizesWindowText, sizeText } from "../labels";
import { coversWindow } from "../model";
import type { Hip4ActivityRead } from "../read";

const pick = (answer: Hip4Activity) => answer.sizes;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: Hip4ActivitySizes) => data.fills === 0;

/** Do small or large fills make the volume? Each size class: its part of the fills against its part of the contracts. */
export function SizeSharesPanel({ read }: { read: Hip4ActivityRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.sizes.data ?? null;
  const rows = data ? sizeShares(data) : [];
  const covered = state.status === "loading" || state.status === "error";
  const status = covered || data === null || rows.length > 0 ? state.status : "empty";
  const counted = data ? `${coversWindow(data) ? "" : "covers "}${sizesWindowText(data)}` : null;
  const rowOf = new Map(rows.map((row) => [row.id, row]));

  return (
    <Panel
      id="hip4-activity-size-shares"
      title="Fills against contracts"
      suffix={counted ?? "by size of the fill"}
      capture={{ filename: "hip4-activity-size-shares" }}
      legend={
        data && (
          <Legend
            items={[
              { label: `Left: share of the ${formatCount(data.fills)} fills received`, tone: "muted" },
              { label: `Right: share of their ${contractsText(data.contracts)} contracts`, tone: "hip3" },
              { label: "Size is in contracts; splits and merges are left out" },
              ...(phone && counted ? [{ label: counted }] : []),
            ]}
          />
        )
      }
      emptyLabel={data && data.fills > 0 ? `Under ${SIZE_FLOOR} fills in the ${durationText(data.coveredMs)} covered` : "No fill counted yet"}
      skeletonSize={5}
      reserveHeight={200}
      {...state}
      status={status}
    >
      {data && rows.length > 0 && (
        <TwoShareBars
          rows={rows.map((row) => ({ id: row.id, left: row.fills, right: row.contracts }))}
          caption="Share of the fills and of their contracts, by size of the fill"
          noun="Contracts in a fill"
          left={{ head: "Fills", of: "of the fills" }}
          right={{ head: "Contracts", of: "of the contracts" }}
          missing={REASON.share}
          name={(id) => (
            <span tabIndex={0} className="mono focus-ring rounded-[2px]">
              {rowOf.has(id) ? sizeText(rowOf.get(id)!.size) : id}
            </span>
          )}
          tip={(id) => {
            const row = rowOf.get(id);
            return row ? (
              <>
                <TipTitle>{`${sizeText(row.size)} ${row.size.max === 1 ? "contract" : "contracts"} in a fill`}</TipTitle>
                <TipLine>
                  <TipFigure label="Fills" value={formatCount(row.size.fills)} />
                  <TipFigure label="Share" value={pctText(row.fills)} />
                </TipLine>
                <TipLine>
                  <TipFigure label="Contracts" value={contractsText(row.size.contracts)} />
                  {row.contracts !== null && <TipFigure label="Share" value={pctText(row.contracts)} />}
                </TipLine>
              </>
            ) : null;
          }}
        />
      )}
    </Panel>
  );
}
