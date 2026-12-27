import { formatCount, formatPct, truncateAddress } from "@/lib/formatters/numberFormatting";
import type { SpotTokenHead, SpotTokenOrigin } from "@/services/spot";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { AddressLink, Missing } from "../shared/cells";
import { DEPLOYER_REASON } from "../shared/figure-reasons";
import { hypeAmount } from "../shared/labels";
import type { Fact } from "./FactList";
import { daysBefore } from "./model";

/** The facts of a token's origin, on the screen and in the Report. */

export function originAge(origin: SpotTokenOrigin, asOf: number): string | null {
  const days = origin.ageDays ?? (origin.deployedAt === null ? null : daysBefore(origin.deployedAt, asOf));
  if (days === null) return null;
  return `${formatCount(days)} ${days === 1 ? "day" : "days"} before the read`;
}

function deployer(origin: SpotTokenOrigin) {
  if (origin.deployer === null) {
    const reason = DEPLOYER_REASON[origin.deployerReason ?? "details_unread"];
    return <Missing word={reason.short} reason={reason.long} />;
  }
  return (
    <span className="inline-flex min-w-0 flex-wrap items-baseline gap-x-2">
      <AddressLink address={origin.deployer} />
      {origin.from === "sale" && <span className="text-[12px] text-text-secondary">from the past sale of its deploy slot</span>}
    </span>
  );
}

export function originFacts(origin: SpotTokenOrigin, head: SpotTokenHead | null): Fact[] {
  const paid =
    origin.deployGas === null || origin.deployGasUnit === null ? <NoData reason="The price paid for the deploy slot is not read" /> : <span className="mono">{`${hypeAmount(origin.deployGas)} ${origin.deployGasUnit}`}</span>;
  return [
    { label: "Deployer", value: deployer(origin) },
    { label: "Paid for the slot", value: paid },
    {
      label: "Genesis",
      value: origin.genesisAddresses === null ? <NoData reason="The genesis of this token is not read" /> : <span className="mono">{`${formatCount(origin.genesisAddresses)} ${origin.genesisAddresses === 1 ? "address" : "addresses"}`}</span>,
    },
    { label: "Deployer fee share", value: origin.feeShare === null ? <NoData reason="The fee share of the deployer is not read" /> : <span className="mono">{formatPct(origin.feeShare, { decimals: 0 })}</span> },
    {
      label: "HyperEVM contract",
      value: origin.evmContract === null ? <NoData reason="No HyperEVM contract is given for this token" /> : <span className="mono" title={origin.evmContract}>{truncateAddress(origin.evmContract)}</span>,
    },
    ...(head?.fullName ? [{ label: "Full name", value: head.fullName }] : []),
    ...(head ? [{ label: "Token id", value: <span className="mono break-all">{head.tokenId}</span> }] : []),
  ];
}
