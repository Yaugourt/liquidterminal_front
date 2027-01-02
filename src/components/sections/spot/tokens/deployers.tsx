import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { SpotDeployerRow } from "@/services/spot";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { AddressLink } from "../shared/cells";
import { dayText } from "../shared/labels";

/** What the deployers panel and the Report write of a deployer. */

export const deployerName = (row: SpotDeployerRow): string => row.name ?? truncateAddress(row.address);

export const deployerLink = (row: SpotDeployerRow) => <AddressLink address={row.address} name={row.name ?? undefined} />;

export const lastLaunchValue = (row: SpotDeployerRow) => (row.lastLaunchAt === null ? <NoData reason="No deploy time is read for its tokens" /> : dayText(row.lastLaunchAt));
