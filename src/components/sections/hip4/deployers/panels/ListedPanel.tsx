"use client";

import { useMemo } from "react";
import type { Hip4Deployers, Hip4DeployersShares } from "@/services/hip4";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { DeployerName, deployerLabel } from "../../shared/DeployerName";
import { ListedTradedPanel } from "../../shared/ListedTradedPanel";
import { listedByDeployer } from "../charts-model";
import type { Hip4DeployersRead } from "../read";

const pick = (answer: Hip4Deployers) => answer.shares;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: Hip4DeployersShares) => data.markets.parts.length === 0;

/** Who fills the shelf, and who gets the trading? Each deployer's part of the open markets against its part of the contracts. */
export function ListedPanel({ read }: { read: Hip4DeployersRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const shares = read.data?.shares.data ?? null;
  const model = useMemo(() => (shares && shares.markets.parts.length > 0 ? listedByDeployer(shares) : null), [shares]);
  const unlisted = new Set((read.data?.table.data?.rows ?? []).filter((row) => !row.inRegistry).map((row) => row.deployer));
  // A name with a page is a link and takes the focus by itself.
  const name = (id: string) =>
    unlisted.has(id) && deployerLabel(id) === id ? (
      <span tabIndex={0} className="mono focus-ring rounded-[2px]">
        {id}
      </span>
    ) : (
      <DeployerName deployer={id} listed={!unlisted.has(id)} />
    );
  return <ListedTradedPanel id="hip4-deployers-listed" suffix="by deployer" noun="Deployer" model={model} state={state} text={deployerLabel} name={name} />;
}
