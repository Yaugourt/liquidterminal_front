"use client";

import { useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { RankBar } from "@/components/socle/RankBar";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Deployers, Hip4DeployersShares } from "@/services/hip4";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pctText } from "../../../hip3/shared/labels";
import { collateralText, contractsText } from "../../shared/labels";
import { hip4Door } from "../../shared/doors";
import { DeployerName } from "../../shared/DeployerName";
import { Dash } from "../cells";
import { WHY } from "../labels";
import { BAR_FLOOR, MEASURES, shareMeasure, type Measure } from "../model";
import type { Hip4DeployersRead } from "../read";

const pick = (answer: Hip4Deployers) => answer.shares;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: Hip4DeployersShares) => data.markets.parts.length === 0;

const valueText = (measure: Measure, value: number) => (measure === "contracts" ? contractsText(value) : measure === "collateral" ? collateralText(value) : formatCount(value));

/**
 * The part of the section each deployer holds, one measure at a time (no read on a switch). A full bar is the whole
 * section, so the bars of the three measures read on one scale; under 1% no bar is drawn and the share is written.
 */
export function SharePanel({ read }: { read: Hip4DeployersRead }) {
  const [choice, setChoice] = useState<Measure>("contracts");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const shares = read.data?.shares.data ?? null;
  const offered = MEASURES.filter(({ value }) => shares !== null && shareMeasure(shares, value).total !== null);
  const measure = offered.some(({ value }) => value === choice) ? choice : (offered[0]?.value ?? choice);
  const { head, words } = MEASURES.find(({ value }) => value === measure) ?? MEASURES[0];

  const parts = shares ? [...shareMeasure(shares, measure).parts].sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || a.deployer.localeCompare(b.deployer)) : [];
  const drawn = parts.filter((part) => part.share !== null && part.share >= BAR_FLOOR);
  const first = parts[0];
  const unlisted = new Set((read.data?.table.data?.rows ?? []).filter((row) => !row.inRegistry).map((row) => row.deployer));

  return (
    <Panel
      id="hip4-deployers-share"
      title="Share of the section"
      suffix="by deployer, one measure at a time"
      control={
        offered.length > 1 ? (
          <span className="flex items-center gap-2">
            <span className="text-[13px] text-text-secondary max-[760px]:sr-only">Measure</span>
            <PanelSegment label="Share of the section by a measure" options={offered} value={measure} onChange={setChoice} />
          </span>
        ) : undefined
      }
      capture={{ filename: "hip4-deployers-share", claim: first && first.share !== null && first.share > 0 ? `The first row holds ${pctText(first.share)} of the ${words}.` : undefined }}
      figures={
        parts.length > 0 && (
          <Figures>
            <Figure label="Holding at least 1%" size="sm" value={`${formatCount(drawn.length)} of ${formatCount(parts.length)}`} sub={`of the ${words}`} />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "A full bar is the whole section" }, { label: "Under 1% no bar is drawn" }, { label: "Protocol is not in the registry" }]} />}
      door={hip4Door("Activity")}
      emptyLabel="No deployer to compare"
      skeletonSize={6}
      reserveHeight={240}
      {...state}
    >
      <RankBar
        caption={`Share of the ${words} by deployer`}
        head={["Deployer", "", head, "Share"]}
        max={1}
        rows={parts.map(({ deployer, value, share }) => ({
          id: deployer,
          label: <DeployerName deployer={deployer} listed={!unlisted.has(deployer)} />,
          segments: share !== null && share >= BAR_FLOOR ? [{ value: share, tone: "hip3" as const }] : [],
          value: value === null ? <Dash why={measure === "collateral" ? WHY.collateral : WHY.contracts} /> : valueText(measure, value),
          share: share === null ? <Dash why={WHY.share} /> : pctText(share),
        }))}
      />
    </Panel>
  );
}
