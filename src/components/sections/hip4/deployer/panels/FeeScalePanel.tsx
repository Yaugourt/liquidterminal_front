"use client";

import { useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4DeployerFees, Hip4DeployerPage } from "@/services/hip4";
import { CardValue, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, type FitColumn } from "../../../hip3/shared/fitColumns";
import { pctText } from "../../../hip3/shared/labels";
import { Dash, WHOLE_IN_IMAGE } from "../../deployers/cells";
import { plural, scaleNumber, WHY } from "../../deployers/labels";
import { scalesBlock } from "../../deployers/model";
import { deployerLabel } from "../../shared/DeployerName";
import { hip4Door } from "../../shared/doors";
import { feeLines, type DeployerScaleLine } from "../model";
import type { Hip4DeployerPageRead } from "../read";

const pick = (page: Hip4DeployerPage) => scalesBlock(page.fees);
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: Hip4DeployerFees) => data.ladder.length === 0 && data.notWritten.outcomes === 0;

const lineId = (line: DeployerScaleLine) => (line.scale === null ? "none" : String(line.scale));
const scaleCell = (line: DeployerScaleLine) => (line.scale === null ? <span className="font-sans text-text-secondary">Not written</span> : <span className="mono">{scaleNumber(line.scale)}</span>);
const shareCell = (line: DeployerScaleLine, end = true) => (line.share === null ? <Dash why={WHY.share} end={end} /> : pctText(line.share));

/**
 * The fee scales written on the deployer's open markets: each value, the markets and outcomes that write it and their part
 * of its markets. A registry entry holds no scale of its own, and no amount is worked out from one.
 */
export function FeeScalePanel({ read }: { read: Hip4DeployerPageRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.fees.data ?? null;
  const lines = useMemo(() => (data ? feeLines(data) : []), [data]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const columns = useMemo(() => {
    const list: Array<FitColumn<DeployerScaleLine>> = [
      { id: "scale", header: "Fee scale", width: "minmax(120px,1fr)", need: 120, fold: 0, cell: scaleCell },
      { id: "markets", header: "Open markets", width: "minmax(96px,1fr)", need: 96, fold: 0, numeric: true, cell: (line) => formatCount(line.markets) },
      { id: "outcomes", header: "Open outcomes", width: "minmax(104px,1fr)", need: 104, fold: 1, numeric: true, cell: (line) => formatCount(line.outcomes) },
      { id: "share", header: "Share of its markets", width: "minmax(132px,1fr)", need: 132, fold: 2, numeric: true, cell: (line) => shareCell(line) },
    ];
    return fitColumns(list, phone ? 0 : boxWidth);
  }, [phone, boxWidth]);
  const name = read.data ? deployerLabel(read.data.deployer) : "";
  const written = data?.ladder.length ?? 0;
  const none = data?.notWritten.outcomes ?? 0;

  return (
    <Panel
      id="hip4-deployer-fee-scale"
      title="Fee scale"
      suffix={phone ? undefined : "as written on its open markets"}
      capture={{ filename: "hip4-deployer-fee-scale", claim: data ? `${name} · ${plural(written, "fee scale", "fee scales")} written; ${plural(none, "outcome writes", "outcomes write")} none.` : undefined }}
      legend={<Legend items={[{ label: "A registry entry holds no scale of its own" }, { label: "A scale is written on each outcome" }]} />}
      door={hip4Door("Deployers")}
      emptyLabel="No open market writes a scale"
      skeletonSize={2}
      reserveHeight={100}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={lines}
          rowId={lineId}
          title="Fee scale"
          description={`The fee scales written on the open markets of ${name}.`}
          card={(line) => (
            <li className="border-t border-border-subtle px-4 py-3 first:border-t-0">
              <div className="grid grid-cols-3 gap-x-3">
                <CardValue label="Fee scale" value={scaleCell(line)} />
                <CardValue label="Markets" value={formatCount(line.markets)} />
                <CardValue label="Share" value={shareCell(line, false)} />
              </div>
              <div className="mt-1.5">
                <CardValue label="Outcomes" value={formatCount(line.outcomes)} />
              </div>
            </li>
          )}
        />
      ) : (
        <div ref={boxRef} className={WHOLE_IN_IMAGE}>
          <DataTable caption="The fee scales written on the open markets" columns={columns} rows={lines} rowId={lineId} rowHeight={32} captureRows={8} emptyLabel="No open market writes a scale" />
        </div>
      )}
    </Panel>
  );
}
