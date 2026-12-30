"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { RankBar } from "@/components/socle/RankBar";
import type { Hip4Deployers, Hip4DeployersTable } from "@/services/hip4";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { ratioText } from "../../deployer/labels";
import { DeployerName, deployerLabel } from "../../shared/DeployerName";
import { hip4Door } from "../../shared/doors";
import { collateralText } from "../../shared/labels";
import { perLocked } from "../charts-model";
import type { Hip4DeployersRead } from "../read";

const pick = (answer: Hip4Deployers) => answer.table;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: Hip4DeployersTable) => data.rows.length === 0;

const names = (deployers: readonly string[]) => deployers.map(deployerLabel).join(", ");

/**
 * How much each deployer's locked USDC trades: its contracts of 24 hours over the USDC locked in its open markets. A ratio
 * on a small base moves with a few trades, so every base is written beside its name.
 */
export function LockedPanel({ read }: { read: Hip4DeployersRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.table.data ?? null;
  const model = useMemo(() => perLocked(data?.rows ?? []), [data]);
  const { rows } = model;
  const top = rows[0];

  return (
    <Panel
      id="hip4-deployers-locked"
      title="Contracts per USDC locked"
      suffix="by deployer"
      capture={{ filename: "hip4-deployers-contracts-per-usdc", claim: top ? `${deployerLabel(top.deployer)}: ${ratioText(top.ratio)} contracts traded in 24 hours for each USDC locked.` : undefined }}
      figures={
        top &&
        model.overall !== null && (
          <Figures>
            <Figure label="Highest" value={ratioText(top.ratio)} sub={deployerLabel(top.deployer)} />
            <Figure label="All of them" size="sm" value={ratioText(model.overall)} sub="contracts per USDC locked" />
          </Figures>
        )
      }
      legend={
        data && (
          <Legend>
            <span>Contracts of 24 h over the USDC locked now, our own method</span>
            <span>Beside a name: its USDC locked</span>
            {model.empty.length > 0 && <span>{`Not drawn, no USDC locked: ${names(model.empty)}`}</span>}
            {model.unread.length > 0 && <span>{`Not drawn, not read: ${names(model.unread)}`}</span>}
          </Legend>
        )
      }
      door={hip4Door("Activity")}
      skeleton="block"
      reserveHeight={240}
      emptyLabel="No deployer has both its contracts and its USDC locked read"
      {...state}
      status={data !== null && data.rows.length > 0 && rows.length === 0 ? "empty" : state.status}
    >
      {rows.length > 0 && (
        <div data-chart="rank-bar">
          <RankBar
            caption="Contracts of 24 hours per USDC locked, by deployer"
            head={["Deployer, USDC locked", "", "Per USDC"]}
            rowHeight={40}
            rows={rows.map((row) => ({
              id: row.deployer,
              label: (
                <span className="flex items-baseline gap-1.5">
                  <DeployerName deployer={row.deployer} listed={row.inRegistry} />
                  <span className="mono text-[12px] text-text-secondary">{collateralText(row.collateral)}</span>
                </span>
              ),
              segments: [{ value: row.ratio, tone: "hip3" as const }],
              value: ratioText(row.ratio),
            }))}
          />
        </div>
      )}
    </Panel>
  );
}
