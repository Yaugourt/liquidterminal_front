import Link from "next/link";
import { cn } from "@/lib/utils";
import { HIP4_PROTOCOL } from "@/services/hip4";

/** Whether the page of one deployer is built. Set it to `true` with that page: every deployer's name links to it. */
const DEPLOYER_PAGE_BUILT: boolean = false;

/** The address of a deployer's own page, or null while the page is not built. */
export const deployerHref = (deployer: string): string | null => (DEPLOYER_PAGE_BUILT ? `/hip4/deployers/${encodeURIComponent(deployer)}` : null);

/** A deployer as the page writes it: the registry's name, or "Protocol" for the markets no deployer runs. */
export const deployerLabel = (deployer: string): string => (deployer === HIP4_PROTOCOL ? "Protocol" : deployer);

/** A deployer's name, in mono when it is a registry name. It is the door to the deployer's page once there is one. */
export function DeployerName({ deployer }: { deployer: string }) {
  const href = deployerHref(deployer);
  const face = deployer === HIP4_PROTOCOL ? undefined : "mono";
  if (href === null) return <span className={face}>{deployerLabel(deployer)}</span>;
  return (
    <Link href={href} className={cn(face, "focus-ring rounded-[2px] underline-offset-2 hover:underline")}>
      {deployerLabel(deployer)}
    </Link>
  );
}
