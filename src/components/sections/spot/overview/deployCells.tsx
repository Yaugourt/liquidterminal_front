import { formatUtcDay, formatUtcClock } from "@/lib/formatters/dateFormatting";
import { formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { SpotDeployRow } from "@/services/spot";
import { spanText } from "../../hip4/settled/labels";
import { DeployerAddress, Missing } from "../shared/cells";
import { hypeAmount } from "../shared/labels";

/** The cells of a deploy, shared by the table of the screen, the phone cards and the Report. */

const NOT_READ = "The details of this token are not read";

const notRead = <Missing word="not read" reason={NOT_READ} />;

export const paidCell = (row: SpotDeployRow) => (row.paidHype === null ? notRead : hypeAmount(row.paidHype));

/** The age of a deploy at the read (`14d 10h ago`), its day and time in the title. */
export function deployedCell(row: SpotDeployRow, readAt: number | null) {
  if (row.deployedAt === null) return notRead;
  const when = `${formatUtcDay(row.deployedAt)} ${new Date(row.deployedAt).getUTCFullYear()} ${formatUtcClock(row.deployedAt)} UTC`;
  return <span title={when}>{readAt === null ? formatUtcDay(row.deployedAt) : `${spanText(readAt - row.deployedAt)} ago`}</span>;
}

/** The 24 hour volume of a deploy's token: a token without a pair says so, a pair with no trade too. */
export function volumeCell(row: SpotDeployRow) {
  if (!row.hasPair) return <Missing word="no pair" reason="This token has no pair yet" />;
  if (row.volume24h === null) return <Missing word="not read" reason="The volume of this token is not read" />;
  if (row.volume24h === 0) return <span title="No trade in 24 hours">no trade</span>;
  return formatUsdFigure(row.volume24h);
}

export const deployerCell = (row: SpotDeployRow) => (row.deployer === null ? notRead : <DeployerAddress address={row.deployer} />);
