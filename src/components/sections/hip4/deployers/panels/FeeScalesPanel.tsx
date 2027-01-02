"use client";

import { Fragment, useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { SplitBar } from "@/components/socle/SplitBar";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Deployers, Hip4DeployersFees } from "@/services/hip4";
import { CardValue, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, type FitColumn } from "../../../hip3/shared/fitColumns";
import { pctText } from "../../../hip3/shared/labels";
import { deployerLabel, DeployerName } from "../../shared/DeployerName";
import { Dash, WHOLE_IN_IMAGE } from "../../shared/cells";
import { plural, scaleNumber, WHY } from "../labels";
import { scaleLines, scalesBlock, type ScaleLine } from "../model";
import type { Hip4DeployersRead } from "../read";

const pick = (answer: Hip4Deployers) => scalesBlock(answer.fees);
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: Hip4DeployersFees) => data.ladder.length === 0 && data.notWritten.markets === 0;

const lineId = (line: ScaleLine) => (line.scale === null ? "none" : String(line.scale));
const scaleCell = (line: ScaleLine) => (line.scale === null ? <span className="font-sans text-text-secondary">Not written</span> : <span className="mono">{scaleNumber(line.scale)}</span>);
const shareCell = (line: ScaleLine) => (line.share === null ? <Dash why={WHY.share} /> : pctText(line.share));

/** The deployers that write a scale, each by name; a list the answer cannot give is a dash. */
function Writers({ line, unlisted }: { line: ScaleLine; unlisted: ReadonlySet<string> }) {
  if (line.writers === null) return <Dash why={WHY.writers} end={false} />;
  return (
    <span className="line-clamp-2 min-w-0 whitespace-normal leading-[18px]" title={line.writers.map(deployerLabel).join(", ")}>
      {line.writers.map((deployer, index) => (
        <Fragment key={deployer}>
          {index > 0 && ", "}
          <DeployerName deployer={deployer} listed={!unlisted.has(deployer)} />
        </Fragment>
      ))}
    </span>
  );
}

/**
 * The fee scales written on the open markets: each value, the markets that write it, their share and the deployers. A
 * registry entry holds no scale of its own, so only what the markets write is shown, and no amount is worked out from it.
 */
export function FeeScalesPanel({ read }: { read: Hip4DeployersRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.fees.data ?? null;
  const lines = useMemo(() => (data ? scaleLines(data) : []), [data]);
  const unlisted = useMemo(() => new Set((data?.rows ?? []).filter((row) => !row.inRegistry).map((row) => row.deployer)), [data]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();

  const columns = useMemo(() => {
    const list: Array<FitColumn<ScaleLine>> = [
      { id: "scale", header: "Fee scale", width: "minmax(96px,0.8fr)", need: 96, fold: 0, cell: scaleCell },
      { id: "markets", header: "Open markets", width: "minmax(92px,0.7fr)", need: 92, fold: 0, numeric: true, cell: (line) => formatCount(line.markets) },
      { id: "share", header: "Share of open markets", width: "minmax(140px,0.8fr)", need: 140, fold: 1, numeric: true, cell: shareCell },
      { id: "writers", header: "Deployers", width: "minmax(130px,1.8fr)", need: 130, fold: 0, cell: (line) => <Writers line={line} unlisted={unlisted} /> },
    ];
    return fitColumns(list, phone ? 0 : boxWidth);
  }, [phone, boxWidth, unlisted]);

  const written = data?.ladder.length ?? 0;
  const none = data?.notWritten.markets ?? 0;
  const markets = lines.reduce((sum, line) => sum + line.markets, 0);

  return (
    <Panel
      id="hip4-fee-scales"
      title="Fee scales"
      suffix="as written on the open markets"
      capture={{ filename: "hip4-fee-scales", claim: data ? `The open markets write ${plural(written, "fee scale", "fee scales")}; ${plural(none, "market writes", "markets write")} none.` : undefined }}
      figures={
        data && (
          <Figures>
            <Figure label="Scales in use" size="sm" value={formatCount(written)} sub={none > 0 ? `${plural(none, "market writes", "markets write")} none` : "every market writes one"} />
          </Figures>
        )
      }
      legend={<Legend items={[...(written > 0 && !phone ? [{ label: "A scale written", tone: "hip3" as const }] : []), ...(none > 0 && !phone ? [{ label: "None written", tone: "muted" as const }] : []), { label: "A registry entry holds no scale" }]} />}
      emptyLabel="No open market writes a scale"
      skeletonSize={3}
      reserveHeight={140}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={lines}
          rowId={lineId}
          title="Fee scales"
          description="The fee scales written on the open markets."
          card={(line) => (
            <li className="border-t border-border-subtle px-4 py-3 first:border-t-0">
              <div className="grid grid-cols-3 gap-x-3">
                <CardValue label="Fee scale" value={scaleCell(line)} />
                <CardValue label="Open markets" value={formatCount(line.markets)} />
                <CardValue label="Share" value={shareCell(line)} />
              </div>
              <div className="mt-1.5">
                <CardValue label="Deployers" words value={<Writers line={line} unlisted={unlisted} />} />
              </div>
            </li>
          )}
        />
      ) : (
        <div ref={boxRef} className={WHOLE_IN_IMAGE}>
          <SplitBar className="mb-3" parts={[{ value: markets - none, tone: "hip3" }, { value: none, tone: "muted" }]} />
          <DataTable caption="The fee scales written on the open markets" columns={columns} rows={lines} rowId={lineId} rowHeight={38} captureRows={8} emptyLabel="No open market writes a scale" />
        </div>
      )}
    </Panel>
  );
}
