"use client";

import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4AwaitingRow, Hip4Settled } from "@/services/hip4";
import { StatusLine } from "../../../perpetuals/shared/checkup/StatusLine";
import { CardValue, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, type FitColumn } from "../../../hip3/shared/fitColumns";
import { WHOLE_IN_IMAGE } from "../../shared/cells";
import { hip4Door } from "../../shared/doors";
import { closesText } from "../../shared/labels";
import { MarketCell } from "../../shared/MarketCell";
import { spanText } from "../labels";
import type { Hip4SettledRead } from "../read";

const pick = (answer: Hip4Settled) => answer.awaiting;
const EXPECTED = ["hyperliquid"] as const;

/** Rows drawn before "Show all". */
const FIRST_ROWS = 10;

const marketId = (row: Hip4AwaitingRow) => `${row.kind}-${row.id}`;
/** A market awaiting its result has a closing time: the list is made of the ones past it. */
const closedAt = (row: Hip4AwaitingRow, readAt: number | null) => (row.closesAt === null ? "" : closesText(row.closesAt, readAt));

const columns = (readAt: number | null): Array<FitColumn<Hip4AwaitingRow>> => [
  { id: "market", header: "Market", width: "minmax(220px,2.4fr)", need: 220, fold: 0, cell: (row) => <MarketCell row={row} /> },
  { id: "closed", header: "Closed, UTC", width: "minmax(112px,0.5fr)", need: 112, fold: 0, numeric: true, cell: (row) => closedAt(row, readAt) },
  { id: "waiting", header: "Waiting", width: "minmax(72px,0.4fr)", need: 72, fold: 0, numeric: true, cell: (row) => spanText(row.waitMs) },
];

/**
 * The markets whose closing time has passed and that Hyperliquid still lists: the longest wait first. With none, one line
 * says so instead of an empty panel.
 */
export function AwaitingPanel({ read }: { read: Hip4SettledRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.awaiting ?? null;
  const data = block?.data ?? null;
  const readAt = block?.readAt ?? null;
  const rows = data?.rows ?? [];
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();

  if (data && data.total === 0) {
    return (
      <StatusLine title="Nothing is awaiting its result">
        None of the {formatCount(data.marketsOpen)} open markets is past its closing time.
      </StatusLine>
    );
  }

  return (
    <Panel
      id="hip4-settled-awaiting"
      title="Awaiting settlement"
      suffix="closing time passed, still listed"
      capture={{ filename: "hip4-awaiting-settlement", claim: data ? `${formatCount(data.total)} of ${formatCount(data.marketsOpen)} open HIP-4 markets are past their closing time with no result yet.` : undefined }}
      figures={
        data && (
          <Figures>
            <Figure label="Markets awaiting" value={formatCount(data.total)} sub={`of ${formatCount(data.marketsOpen)} open`} />
            {rows.length > 0 && <Figure label="Longest wait" size="sm" value={spanText(rows[0].waitMs)} sub="since its closing time" />}
          </Figures>
        )
      }
      legend={<Legend items={data && data.total > rows.length ? [{ label: `The ${formatCount(rows.length)} waiting the longest are listed` }] : [{ label: "Waiting: from the closing time to the read" }]} />}
      door={hip4Door("Markets")}
      skeletonSize={4}
      reserveHeight={180}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={marketId}
          title="Awaiting settlement"
          description="The markets past their closing time that have no result yet, the longest wait first."
          card={(row) => (
            <li className="border-t border-border-subtle px-4 py-3 first:border-t-0">
              <MarketCell row={row} wrap />
              <div className="mt-1.5 grid grid-cols-2 gap-x-3">
                <CardValue label="Closed, UTC" value={closedAt(row, readAt)} />
                <CardValue label="Waiting" value={spanText(row.waitMs)} />
              </div>
            </li>
          )}
        />
      ) : (
        <div ref={boxRef} className={WHOLE_IN_IMAGE}>
          <DataTable caption="Markets awaiting their result" columns={fitColumns(columns(readAt), boxWidth)} rows={rows} rowId={marketId} rowHeight={38} pageSize={FIRST_ROWS} captureRows={FIRST_ROWS} />
        </div>
      )}
    </Panel>
  );
}
