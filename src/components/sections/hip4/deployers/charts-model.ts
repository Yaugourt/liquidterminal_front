import type { Hip4DeployersShares } from "@/services/hip4";
import { listedTraded, type ListedTraded } from "../shared/listed-traded";

/** The open markets against the contracts traded, by deployer (the protocol is one of the groups): the `shares` block as the back cut it. */
export function listedByDeployer(shares: Hip4DeployersShares): ListedTraded {
  const contracts = new Map(shares.contracts24h.parts.map((part) => [part.deployer, part]));
  return listedTraded(
    shares.markets.parts.map((part) => ({ id: part.deployer, markets: part.value ?? 0, contracts: contracts.get(part.deployer)?.value ?? null, contractsShare: contracts.get(part.deployer)?.share ?? null }))
  );
}
